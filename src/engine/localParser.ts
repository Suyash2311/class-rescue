import { INITIAL_FACULTY_POOL, INITIAL_ROOM_POOL, TIME_SLOTS } from '../data/initialData.ts';
import type { ParseResult, ParsedTarget, ResourceKind, TimeSlot } from '../types/timetable.ts';
import { formatRoomLabel, formatSlotList, SLOT_HOURS } from './timeUtils.ts';

function normalizeHour(raw: number): number {
  if (raw === 1) return 13;
  if (raw === 2) return 14;
  return raw;
}

export function extractTimeSlots(input: string): { slots: TimeSlot[]; timePhrase?: string } | null {
  const text = input.toLowerCase().replace(/[–—]/g, '-');

  // 1. Whole day / today / full day / all day / entire day
  const wholeDayMatch = text.match(/\b(whole\s+day|full\s+day|all\s+day|entire\s+day|all\s+slots|today)\b/);
  const hasSpecificHourCue =
    /\b(after|post|from|before|until|till|at)\s+(10|11|12|1)\b/.test(text) ||
    /\b(10|11|12)\s*(?:-|to)\s*(11|12|1|13)\b/.test(text);

  // 2. Explicit range: "10-12", "11-12", "12-1", "from 10 to 12", "between 11 and 1"
  const rangeMatch = text.match(
    /(?:from\s+|between\s+)?\b(10|11|12)(?::00)?\s*(?:am|pm)?\s*(?:-|to|and)\s*(11|12|1|13)(?::00)?\s*(?:am|pm)?\b/,
  );
  if (rangeMatch) {
    const start = normalizeHour(parseInt(rangeMatch[1], 10));
    const end = normalizeHour(parseInt(rangeMatch[2], 10));
    if (end > start) {
      const matchedSlots = TIME_SLOTS.filter((slot) => {
        const h = SLOT_HOURS[slot];
        return h.start >= start && h.end <= end;
      });
      if (matchedSlots.length > 0) {
        return { slots: matchedSlots, timePhrase: rangeMatch[0].trim() };
      }
    }
  }

  // 3. "after 11" / "post 11" / "from 11 onwards" / "11 onwards" / "since 11"
  const afterMatch = text.match(
    /\b(?:after|post|from|since|starting(?:\s+at)?)\s+(10|11|12)(?::00)?\s*(?:am|pm)?(?:\s+onwards?)?\b/,
  );
  if (afterMatch) {
    const start = normalizeHour(parseInt(afterMatch[1], 10));
    const matchedSlots = TIME_SLOTS.filter((slot) => SLOT_HOURS[slot].start >= start);
    if (matchedSlots.length > 0) {
      return { slots: matchedSlots, timePhrase: afterMatch[0].trim() };
    }
  }

  const onwardsMatch = text.match(/\b(10|11|12)(?::00)?\s*(?:am|pm)?\s+onwards?\b/);
  if (onwardsMatch) {
    const start = normalizeHour(parseInt(onwardsMatch[1], 10));
    const matchedSlots = TIME_SLOTS.filter((slot) => SLOT_HOURS[slot].start >= start);
    if (matchedSlots.length > 0) {
      return { slots: matchedSlots, timePhrase: onwardsMatch[0].trim() };
    }
  }

  // 4. "before 11" / "before 12" / "until 11" / "till 12"
  const beforeMatch = text.match(
    /\b(?:before|until|till|upto|up\s+to)\s+(10|11|12|1|13)(?::00)?\s*(?:am|pm)?\b/,
  );
  if (beforeMatch) {
    const end = normalizeHour(parseInt(beforeMatch[1], 10));
    const matchedSlots = TIME_SLOTS.filter((slot) => SLOT_HOURS[slot].end <= end);
    if (matchedSlots.length > 0) {
      return { slots: matchedSlots, timePhrase: beforeMatch[0].trim() };
    }
  }

  // 5. Specific single slot shorthand like "at 11" or "11 o'clock"
  const atMatch = text.match(/\b(?:at|during)\s+(10|11|12)(?::00)?\s*(?:am|pm)?\b/);
  if (atMatch) {
    const start = normalizeHour(parseInt(atMatch[1], 10));
    const matchedSlots = TIME_SLOTS.filter((slot) => SLOT_HOURS[slot].start === start);
    if (matchedSlots.length > 0) {
      return { slots: matchedSlots, timePhrase: atMatch[0].trim() };
    }
  }

  // 6. Time-of-day generic cues
  if (/\b(afternoon|second\s+half|late\s+morning)\b/.test(text) && !hasSpecificHourCue) {
    return { slots: ['11–12', '12–1'], timePhrase: 'post 11' };
  }
  if (/\bmorning\b/.test(text) && !hasSpecificHourCue) {
    return { slots: ['10–11', '11–12'], timePhrase: 'morning (10–12)' };
  }

  // 7. Fall back to "today" / "whole day"
  if (wholeDayMatch && !hasSpecificHourCue) {
    return { slots: [...TIME_SLOTS], timePhrase: wholeDayMatch[0].trim() };
  }

  return null;
}

function extractReason(input: string): string | undefined {
  const lower = input.toLowerCase();
  if (/pcs?\s+(are\s+)?(down|broken|not\s+working|dead|out)|computer/.test(lower)) return 'PCs down';
  if (/power\s*(cut|outage)|no\s+electricity/.test(lower)) return 'power outage';
  if (/projector|ac\s+(is\s+)?down|maintenance|repair|under\s+maintenance/.test(lower)) return 'maintenance';
  if (/sick|unwell|medical|fever|emergency|ill/.test(lower)) return 'medical/emergency leave';
  if (/on\s+leave|leave|absent|won'?t\s+be\s+there|not\s+available|unavailable|not\s+coming|out\s+of\s+station/.test(lower))
    return 'unavailable / on leave';
  if (/meeting|seminar|workshop|busy/.test(lower)) return 'busy / meeting';
  return undefined;
}

interface MatchedResource {
  kind: ResourceKind;
  name: string;
}

function extractResources(input: string): {
  matched: MatchedResource[];
  ambiguousLab: boolean;
  ambiguousRoom: boolean;
  unknownFacultyCandidate?: string;
} {
  const lower = input.toLowerCase();
  const matched: MatchedResource[] = [];
  const seen = new Set<string>();

  const add = (kind: ResourceKind, name: string) => {
    const key = `${kind}:${name}`;
    if (!seen.has(key)) {
      seen.add(key);
      matched.push({ kind, name });
    }
  };

  // Match known faculty
  for (const f of INITIAL_FACULTY_POOL) {
    const re = new RegExp(`\\b${f.name.toLowerCase()}\\b`, 'i');
    if (re.test(lower)) {
      add('faculty', f.name);
    }
  }

  // Match specific rooms (Lab 1, Lab 2, 301, 302, 303)
  let mentionedSpecificLab = false;
  for (const r of INITIAL_ROOM_POOL) {
    if (r.type === 'lab') {
      const labNum = r.name.replace(/\D+/g, '');
      const re = new RegExp(`\\blab\\s*${labNum}\\b`, 'i');
      if (re.test(lower)) {
        add('room', r.name);
        mentionedSpecificLab = true;
      }
    }
  }

  // Handle "Lab 1 and Lab 2", "Labs 1 and 2", "Lab 1 & 2", "both labs", or "all labs"
  if (/\b(both|all)\s+labs?\b/i.test(lower) || /\blabs?\s*1\s*(?:and|&|,)\s*(?:lab\s*)?2\b/i.test(lower)) {
    for (const r of INITIAL_ROOM_POOL) {
      if (r.type === 'lab') add('room', r.name);
    }
    mentionedSpecificLab = true;
  }

  // Handle "Room 301", "Room 302", "301", "302", "303"
  let mentionedSpecificRoom = false;
  for (const r of INITIAL_ROOM_POOL) {
    if (r.type === 'classroom') {
      const re = new RegExp(`\\b(?:room\\s*)?${r.name}\\b`, 'i');
      if (re.test(lower)) {
        add('room', r.name);
        mentionedSpecificRoom = true;
      }
    }
  }

  // Detect ambiguous "lab is down" without specifying 1 or 2
  const ambiguousLab =
    !mentionedSpecificLab && /\blabs?\b/i.test(lower) && !/\bdbms\s+lab\b/i.test(lower);

  // Detect ambiguous "room is down" without specifying number
  const ambiguousRoom =
    !mentionedSpecificRoom && /\b(?:class)?room\b/i.test(lower) && matched.length === 0;

  // Detect unknown faculty pattern like "Sharma sir is on leave" or "Prof. Mehta"
  let unknownFacultyCandidate: string | undefined;
  if (matched.length === 0) {
    const honorificMatch = input.match(
      /\b([A-Z][a-z]+)\s+(?:sir|ma'?am|madam|mam)\b|\b(?:prof\.?|dr\.?|mr\.?|mrs\.?|ms\.?)\s+([A-Z][a-z]+)/i,
    );
    if (honorificMatch) {
      const candidate = (honorificMatch[1] ?? honorificMatch[2] ?? '').trim();
      const isKnown = INITIAL_FACULTY_POOL.some(
        (f) => f.name.toLowerCase() === candidate.toLowerCase(),
      );
      if (candidate && !isKnown) {
        unknownFacultyCandidate = candidate;
      }
    }
  }

  return { matched, ambiguousLab, ambiguousRoom, unknownFacultyCandidate };
}

export function parseDisruptionLocally(rawInput: string): ParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      kind: 'clarify',
      source: 'local',
      rawText: rawInput,
      missingFields: ['resource', 'time'],
      question:
        'Please describe the disruption, including who or which room is unavailable and for which time window.',
      suggestions: [
        'Patil sir is on leave after 11',
        'Lab 2 PCs are down today',
        'Deshmukh is unavailable 11–12',
      ],
    };
  }

  const { matched, ambiguousLab, ambiguousRoom, unknownFacultyCandidate } =
    extractResources(trimmed);
  const timeInfo = extractTimeSlots(trimmed);
  const reason = extractReason(trimmed);

  // Unknown faculty name — never guess
  if (unknownFacultyCandidate) {
    const knownFaculty = INITIAL_FACULTY_POOL.map((f) => f.name).join(', ');
    return {
      kind: 'clarify',
      source: 'local',
      rawText: trimmed,
      missingFields: ['known_resource'],
      question: `I couldn't find "${unknownFacultyCandidate}" in today's faculty list. Known faculty are: ${knownFaculty}. Who is unavailable?`,
      suggestions: INITIAL_FACULTY_POOL.map(
        (f) => `${f.name} is on leave ${timeInfo?.timePhrase ?? 'today'}`,
      ).slice(0, 3),
    };
  }

  // Ambiguous lab reference
  if (ambiguousLab && matched.filter((m) => m.kind === 'room').length === 0) {
    const timeSuffix = timeInfo?.timePhrase ?? 'today';
    return {
      kind: 'clarify',
      source: 'local',
      rawText: trimmed,
      missingFields: ['room_number'],
      question: 'Which lab is unavailable? Please specify Lab 1, Lab 2, or both labs.',
      suggestions: [
        `Lab 2 is down ${timeSuffix}`,
        `Lab 1 is down ${timeSuffix}`,
        `Lab 1 and Lab 2 are down ${timeSuffix}`,
      ],
    };
  }

  // Ambiguous classroom reference
  if (ambiguousRoom) {
    const timeSuffix = timeInfo?.timePhrase ?? 'today';
    return {
      kind: 'clarify',
      source: 'local',
      rawText: trimmed,
      missingFields: ['room_number'],
      question: 'Which room is unavailable? Known rooms are 301, 302, 303, Lab 1, and Lab 2.',
      suggestions: [
        `Room 302 is unavailable ${timeSuffix}`,
        `Room 301 is unavailable ${timeSuffix}`,
        `Lab 2 is down ${timeSuffix}`,
      ],
    };
  }

  // Missing resource completely
  if (matched.length === 0) {
    const knownFaculty = INITIAL_FACULTY_POOL.map((f) => f.name).join(', ');
    const knownRooms = INITIAL_ROOM_POOL.map((r) => formatRoomLabel(r.name)).join(', ');
    return {
      kind: 'clarify',
      source: 'local',
      rawText: trimmed,
      missingFields: timeInfo ? ['resource'] : ['resource', 'time'],
      question: `I couldn't tell which faculty member or room is affected. Please specify one from Faculty (${knownFaculty}) or Rooms (${knownRooms})${timeInfo ? '.' : ' along with the time window.'}`,
      suggestions: [
        'Patil sir is on leave after 11',
        'Lab 2 PCs are down today',
        'Kulkarni is on leave 11–12',
      ],
    };
  }

  // Resource found, but time window is missing — NEVER guess!
  if (!timeInfo || timeInfo.slots.length === 0) {
    const resourceNames = matched
      .map((m) => (m.kind === 'room' ? formatRoomLabel(m.name) : m.name))
      .join(' and ');
    return {
      kind: 'clarify',
      source: 'local',
      rawText: trimmed,
      missingFields: ['time'],
      question: `When is ${resourceNames} unavailable? Please specify a time window such as "10–11", "11–12", "after 11", or "today".`,
      suggestions: [
        `${trimmed} after 11`,
        `${trimmed} today`,
        `${trimmed} 11–12`,
      ],
    };
  }

  const targets: ParsedTarget[] = matched.map((m) => ({
    resourceKind: m.kind,
    resourceName: m.name,
    slots: timeInfo.slots,
    reason,
  }));

  const targetDesc = targets
    .map((t) => (t.resourceKind === 'room' ? formatRoomLabel(t.resourceName) : t.resourceName))
    .join(' & ');

  return {
    kind: 'ok',
    source: 'local',
    rawText: trimmed,
    targets,
    timePhrase: timeInfo.timePhrase,
    summary: `${targetDesc} unavailable ${formatSlotList(timeInfo.slots)}${reason ? ` (${reason})` : ''}`,
  };
}

