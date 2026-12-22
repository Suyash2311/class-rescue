import { GoogleGenAI, Type } from '@google/genai';
import { INITIAL_FACULTY_POOL, INITIAL_ROOM_POOL, TIME_SLOTS } from '../data/initialData.ts';
import type {
  EntryResolution,
  ParseResult,
  ParsedTarget,
  TimeSlot,
  UnfixableClass,
} from '../types/timetable.ts';
import { formatRoomLabel, formatSlotList, normalizeSlotToken } from '../engine/timeUtils.ts';

const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_TIMEOUT_MS = 3500;

async function withTimeout<T>(apiCall: Promise<T>, ms: number = GEMINI_TIMEOUT_MS): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => reject(new Error('Timeout')), ms);
  });
  try {
    return await Promise.race([apiCall, timeoutPromise]);
  } finally {
    if (timerId !== undefined) clearTimeout(timerId);
  }
}

export function getStoredApiKey(): string {
  try {
    const localKey = window.localStorage.getItem('classrescue_gemini_api_key');
    if (localKey && localKey.trim()) return localKey.trim();
  } catch {
    // Ignore storage errors
  }
  const envKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  return envKey?.trim() ?? '';
}

export function saveApiKey(key: string): void {
  try {
    if (key.trim()) {
      window.localStorage.setItem('classrescue_gemini_api_key', key.trim());
    } else {
      window.localStorage.removeItem('classrescue_gemini_api_key');
    }
  } catch {
    // Ignore storage errors
  }
}

export function hasEnvApiKey(): boolean {
  const envKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  return Boolean(envKey && envKey.trim());
}

const KNOWN_FACULTY_NAMES = INITIAL_FACULTY_POOL.map((f) => f.name);
const KNOWN_ROOM_NAMES = INITIAL_ROOM_POOL.map((r) => r.name);

function canonicalizeResource(
  kind: string,
  rawName: string,
): { kind: 'faculty' | 'room'; name: string } | null {
  const cleaned = rawName.trim().toLowerCase();
  if (kind === 'faculty') {
    const match = KNOWN_FACULTY_NAMES.find(
      (n) => cleaned === n.toLowerCase() || cleaned.includes(n.toLowerCase()),
    );
    return match ? { kind: 'faculty', name: match } : null;
  }
  if (kind === 'room') {
    const match = KNOWN_ROOM_NAMES.find((n) => {
      const nl = n.toLowerCase();
      return (
        cleaned === nl ||
        cleaned === `room ${nl}` ||
        cleaned.replace(/\s+/g, '') === nl.replace(/\s+/g, '')
      );
    });
    return match ? { kind: 'room', name: match } : null;
  }
  return null;
}

export async function parseDisruptionWithGemini(
  rawInput: string,
  apiKey: string,
): Promise<ParseResult> {
  const ai = new GoogleGenAI({ apiKey });

  const prompt = `You are the natural-language parser for "ClassRescue", a college timetable disruption resolver.
Extract who or which room is unavailable and for which exact time slots.

Known time slots (ONLY use these exact values): ["10–11", "11–12", "12–1"]
Time phrase rules:
- "after 11", "post 11", "11 onwards" => ["11–12", "12–1"]
- "after 10", "post 10" => ["10–11", "11–12", "12–1"]
- "after 12", "post 12" => ["12–1"]
- "before 11", "until 11" => ["10–11"]
- "before 12", "until 12" => ["10–11", "11–12"]
- "today", "whole day", "full day", "all day" => ["10–11", "11–12", "12–1"]
- "11-12" or "11 to 12" => ["11–12"]
- "10-12" or "10 to 12" => ["10–11", "11–12"]

Known faculty: ${JSON.stringify(KNOWN_FACULTY_NAMES)}
Known rooms: ${JSON.stringify(KNOWN_ROOM_NAMES)} (Lab 1 and Lab 2 are labs; 301, 302, 303 are classrooms).

CRITICAL RULES:
1. If the message is ambiguous, missing a time window (e.g., "Patil sir is busy"), says "lab is down" without specifying Lab 1 or Lab 2, or mentions an unknown person/room, DO NOT GUESS. Set needsClarification=true and ask a short, clear clarifying question.
2. Never invent faculty or rooms.
3. For compound messages naming multiple resources (e.g., "Lab 1 and Lab 2 are down today" or "Patil and Deshmukh are on leave after 11"), return a separate entry in \`targets\` for EVERY named resource with the applicable slots.
4. For "both labs" or "all labs", include both "Lab 1" and "Lab 2" as separate entries in \`targets\`.
5. Return ONLY structured JSON matching the schema.

Coordinator message: "${rawInput}"`;

  const response = await withTimeout(
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            needsClarification: { type: Type.BOOLEAN },
            clarifyingQuestion: { type: Type.STRING },
            missingFields: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            suggestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            targets: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  resourceKind: { type: Type.STRING, enum: ['faculty', 'room'] },
                  resourceName: { type: Type.STRING },
                  slots: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  reason: { type: Type.STRING },
                },
                required: ['resourceKind', 'resourceName', 'slots'],
              },
            },
            timePhrase: { type: Type.STRING },
          },
          required: ['needsClarification', 'targets'],
        },
      },
    }),
  );

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Empty response from Gemini API');
  }

  const parsed = JSON.parse(text) as {
    needsClarification: boolean;
    clarifyingQuestion?: string;
    missingFields?: string[];
    suggestions?: string[];
    targets: Array<{
      resourceKind: string;
      resourceName: string;
      slots: string[];
      reason?: string;
    }>;
    timePhrase?: string;
  };

  if (parsed.needsClarification) {
    return {
      kind: 'clarify',
      source: 'gemini',
      rawText: rawInput,
      question:
        parsed.clarifyingQuestion ||
        'Could you clarify which faculty member or room is unavailable and for which time window?',
      missingFields: parsed.missingFields ?? [],
      suggestions:
        parsed.suggestions && parsed.suggestions.length > 0
          ? parsed.suggestions.slice(0, 3)
          : ['Patil sir is on leave after 11', 'Lab 2 PCs are down today'],
    };
  }

  // Strictly validate every AI-extracted entity & time slot against our known universe
  const validatedTargets: ParsedTarget[] = [];
  for (const t of parsed.targets ?? []) {
    const canonical = canonicalizeResource(t.resourceKind, t.resourceName);
    if (!canonical) {
      return {
        kind: 'clarify',
        source: 'gemini',
        rawText: rawInput,
        question: `I couldn't match "${t.resourceName}" to a known faculty member or room. Known faculty: ${KNOWN_FACULTY_NAMES.join(', ')}. Known rooms: ${KNOWN_ROOM_NAMES.join(', ')}.`,
        missingFields: ['known_resource'],
        suggestions: ['Patil sir is on leave after 11', 'Lab 2 PCs are down today'],
      };
    }

    const validSlots: TimeSlot[] = [];
    for (const s of t.slots ?? []) {
      const normalized = TIME_SLOTS.includes(s as TimeSlot)
        ? (s as TimeSlot)
        : normalizeSlotToken(s);
      if (normalized && !validSlots.includes(normalized)) {
        validSlots.push(normalized);
      }
    }

    if (validSlots.length === 0) {
      return {
        kind: 'clarify',
        source: 'gemini',
        rawText: rawInput,
        question: `Which time window is ${canonical.kind === 'room' ? formatRoomLabel(canonical.name) : canonical.name} unavailable? (Options: 10–11, 11–12, 12–1, "after 11", or "today".)`,
        missingFields: ['time'],
        suggestions: [`${rawInput} after 11`, `${rawInput} today`],
      };
    }

    validatedTargets.push({
      resourceKind: canonical.kind,
      resourceName: canonical.name,
      slots: validSlots,
      reason: t.reason,
    });
  }

  if (validatedTargets.length === 0) {
    return {
      kind: 'clarify',
      source: 'gemini',
      rawText: rawInput,
      question:
        'Please specify which faculty member or room is affected and the time window.',
      missingFields: ['resource', 'time'],
      suggestions: ['Patil sir is on leave after 11', 'Lab 2 PCs are down today'],
    };
  }

  const desc = validatedTargets
    .map((t) =>
      t.resourceKind === 'room'
        ? formatRoomLabel(t.resourceName)
        : t.resourceName,
    )
    .join(' & ');
  const allSlots = Array.from(new Set(validatedTargets.flatMap((t) => t.slots)));
  const slotsStr = formatSlotList(allSlots);
  const firstReason = validatedTargets.find((t) => t.reason)?.reason;
  const reasonStr = firstReason ? ` (${firstReason})` : '';

  return {
    kind: 'ok',
    source: 'gemini',
    rawText: rawInput,
    targets: validatedTargets,
    timePhrase: parsed.timePhrase,
    summary: `${desc} unavailable ${slotsStr}${reasonStr}`,
  };
}

export async function generateNoticeWithGemini(
  changes: EntryResolution[],
  unfixableClasses: UnfixableClass[],
  disruptionSummary: string,
  apiKey: string,
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });

  const factsJson = JSON.stringify(
    {
      disruption: disruptionSummary,
      reassignedClasses: changes.map((c) => ({
        className: c.className,
        subject: c.subject,
        before: {
          time: c.before.timeSlot,
          faculty: c.before.faculty,
          room: formatRoomLabel(c.before.room),
        },
        after: {
          time: c.after.timeSlot,
          faculty: c.after.faculty,
          room: formatRoomLabel(c.after.room),
        },
      })),
      unresolvedClasses: unfixableClasses.map((u) => ({
        className: u.className,
        subject: u.subject,
        time: u.timeSlot,
        room: formatRoomLabel(u.room),
        reason: u.reason,
      })),
    },
    null,
    2,
  );

  const prompt = `Write a short, clear, polite WhatsApp-ready student notice for college students based ONLY on these verified timetable facts (do NOT invent or alter any teacher, room, class, or time):

${factsJson}

Formatting rules:
- Use minimal WhatsApp bold formatting (*bold*) and 1-2 clean emojis.
- State exact class, subject, time, and new teacher/room clearly.
- Keep it concise (under 90 words).
- If there are unresolvedClasses, state politely that those classes are on hold pending coordinator review.
- Return ONLY the ready-to-send notice text.`;

  const response = await withTimeout(
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        temperature: 0.2,
      },
    }),
  );

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Empty notice from Gemini API');
  }
  return text;
}

