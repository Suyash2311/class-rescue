import type {
  DisruptionHistoryItem,
  ResolutionOutcome,
  TimetableEntry,
  Unavailability,
} from '../types/timetable.ts';
import { parseDisruptionLocally } from './localParser.ts';
import { buildLocalNotice } from './noticeGenerator.ts';
import { solveDisruption } from './solver.ts';
import { createId, formatTimestamp } from './timeUtils.ts';
import { validateTimetable } from './validator.ts';
import {
  getStoredApiKey,
  parseDisruptionWithGemini,
} from '../services/geminiService.ts';

export interface ProcessDisruptionResult {
  outcome: ResolutionOutcome;
  nextSchedule: TimetableEntry[];
  nextUnavailabilities: Unavailability[];
  historyEntry?: DisruptionHistoryItem;
  fallbackNotice?: string;
}

export async function processDisruption(params: {
  rawInput: string;
  currentSchedule: TimetableEntry[];
  currentUnavailabilities: Unavailability[];
  currentHistoryLength: number;
  apiKeyOverride?: string;
}): Promise<ProcessDisruptionResult> {
  const {
    rawInput,
    currentSchedule,
    currentUnavailabilities,
    currentHistoryLength,
    apiKeyOverride,
  } = params;
  const apiKey = (apiKeyOverride ?? getStoredApiKey()).trim();
  const timestamp = formatTimestamp();
  const disruptionId = createId('dis');

  let parseResult;
  const fallbackNotice: string | undefined = undefined;

  if (apiKey) {
    try {
      parseResult = await parseDisruptionWithGemini(rawInput, apiKey);
    } catch {
      // Silently fall back to deterministic local NLP parser on timeout or API error
      parseResult = parseDisruptionLocally(rawInput);
    }
  } else {
    parseResult = parseDisruptionLocally(rawInput);
  }

  // Ambiguous or incomplete input — DO NOT guess, DO NOT mutate state
  if (parseResult.kind === 'clarify') {
    return {
      outcome: {
        disruptionId,
        rawInput,
        status: 'clarify',
        source: parseResult.source,
        timestamp,
        summary: 'Clarification needed before making any change',
        clarifyingQuestion: parseResult.question,
        clarifyingSuggestions: parseResult.suggestions,
        parsedTargets: [],
        affectedEntryIds: [],
        invalidatedFixes: [],
        changes: [],
        unfixableClasses: [],
        validation: validateTimetable(currentSchedule, currentUnavailabilities),
      },
      nextSchedule: currentSchedule,
      nextUnavailabilities: currentUnavailabilities,
      fallbackNotice,
    };
  }

  // Convert parsed targets into tracked unavailability records
  const newUnavailabilities: Unavailability[] = parseResult.targets.map((t) => ({
    id: createId('unav'),
    resourceKind: t.resourceKind,
    resourceName: t.resourceName,
    slots: t.slots,
    rawPhrase: parseResult.rawText,
    reason: t.reason,
    disruptionId,
    createdAt: timestamp,
  }));

  // Deterministic solver & validator
  const solverOutput = solveDisruption(
    currentSchedule,
    currentUnavailabilities,
    newUnavailabilities,
    disruptionId,
    parseResult.summary,
    parseResult.targets,
  );

  // Only persist new unavailability records when the disruption is resolved or has no impact
  // (or leave schedule unchanged on no_solution; do not corrupt valid existing timetable state!)
  const nextUnavailabilities =
    solverOutput.status === 'no_solution'
      ? currentUnavailabilities
      : [...currentUnavailabilities, ...newUnavailabilities];

  // Always generate WhatsApp-ready student notice deterministically in code (instant, no extra API call)
  const notice =
    solverOutput.status === 'resolved' || solverOutput.status === 'no_solution'
      ? buildLocalNotice(
          solverOutput.changes,
          solverOutput.unfixableClasses,
          parseResult.summary,
        )
      : buildLocalNotice([], [], parseResult.summary);
  const noticeSource = 'local' as const;

  const outcome: ResolutionOutcome = {
    disruptionId,
    rawInput,
    status: solverOutput.status,
    source: parseResult.source,
    timestamp,
    summary: parseResult.summary,
    parsedTargets: parseResult.targets,
    affectedEntryIds: solverOutput.affectedEntryIds,
    invalidatedFixes: solverOutput.invalidatedFixes,
    changes: solverOutput.changes,
    unfixableClasses: solverOutput.unfixableClasses,
    noSolutionReason: solverOutput.noSolutionReason,
    notice,
    noticeSource,
    validation: solverOutput.validation,
  };

  const historyEntry: DisruptionHistoryItem = {
    id: disruptionId,
    index: currentHistoryLength + 1,
    timestamp,
    rawInput,
    status: solverOutput.status,
    summary: parseResult.summary,
    parsedTargets: parseResult.targets,
    changes: solverOutput.changes,
    invalidatedFixes: solverOutput.invalidatedFixes,
    unfixableClasses: solverOutput.unfixableClasses,
    source: parseResult.source,
  };

  return {
    outcome,
    nextSchedule: solverOutput.nextSchedule,
    nextUnavailabilities,
    historyEntry,
    fallbackNotice,
  };
}

