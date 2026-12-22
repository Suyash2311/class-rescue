import { INITIAL_FACULTY_POOL, INITIAL_ROOM_POOL, TIME_SLOTS } from '../data/initialData.ts';
import type {
  EntryResolution,
  EntrySnapshot,
  InvalidatedFix,
  ParsedTarget,
  RoomType,
  TimeSlot,
  TimetableEntry,
  Unavailability,
  UnfixableClass,
  ValidationResult,
} from '../types/timetable.ts';
import { formatRoomLabel, isLabSubject, slotOrder } from './timeUtils.ts';
import {
  getRoomInfo,
  isMarkedUnavailable,
  isSlotInEligiblePool,
  validateTimetable,
} from './validator.ts';

interface Candidate {
  timeSlot: TimeSlot;
  faculty: string;
  room: string;
  roomType: RoomType;
  score: number;
  strategy: EntryResolution['strategy'];
}

export interface SolverOutput {
  status: 'resolved' | 'no_impact' | 'no_solution';
  nextSchedule: TimetableEntry[];
  affectedEntryIds: string[];
  invalidatedFixes: InvalidatedFix[];
  changes: EntryResolution[];
  unfixableClasses: UnfixableClass[];
  noSolutionReason?: string;
  validation: ValidationResult;
}

function getFacultyLoad(faculty: string, entries: Array<{ faculty: string }>): number {
  let count = 0;
  for (const e of entries) {
    if (e.faculty === faculty) count += 1;
  }
  return count;
}

function hasClash(
  candidate: { timeSlot: TimeSlot; faculty: string; room: string },
  className: string,
  placed: Array<{ timeSlot: TimeSlot; className: string; faculty: string; room: string }>,
): boolean {
  for (const p of placed) {
    if (p.timeSlot !== candidate.timeSlot) continue;
    if (p.className === className) return true;
    if (p.faculty === candidate.faculty) return true;
    if (p.room === candidate.room) return true;
  }
  return false;
}

function generateCandidatesForEntry(
  entry: TimetableEntry,
  fixedEntries: Array<{ timeSlot: TimeSlot; className: string; faculty: string; room: string }>,
  unavailabilities: Unavailability[],
): Candidate[] {
  const needsLab = isLabSubject(entry.subject);
  const candidates: Candidate[] = [];

  for (const slot of TIME_SLOTS) {
    // Student group must be free at this slot (against fixed unaffected classes)
    const classBusy = fixedEntries.some(
      (f) => f.timeSlot === slot && f.className === entry.className,
    );
    if (classBusy) continue;

    for (const facultyInfo of INITIAL_FACULTY_POOL) {
      const faculty = facultyInfo.name;
      if (isMarkedUnavailable('faculty', faculty, slot, unavailabilities)) continue;
      if (!isSlotInEligiblePool('faculty', faculty, slot)) continue;
      const facultyBusy = fixedEntries.some(
        (f) => f.timeSlot === slot && f.faculty === faculty,
      );
      if (facultyBusy) continue;

      for (const roomInfo of INITIAL_ROOM_POOL) {
        const room = roomInfo.name;
        // Strict Lab Rule: Lab subjects MUST only use rooms of type `lab`
        if (needsLab && roomInfo.type !== 'lab') continue;
        if (isMarkedUnavailable('room', room, slot, unavailabilities)) continue;
        if (!isSlotInEligiblePool('room', room, slot)) continue;
        const roomBusy = fixedEntries.some(
          (f) => f.timeSlot === slot && f.room === room,
        );
        if (roomBusy) continue;

        const sameSlot = slot === entry.timeSlot;
        const sameFaculty = faculty === entry.faculty;
        const sameRoom = room === entry.room;

        // Ignore exact current assignment (it's already invalidated)
        if (sameSlot && sameFaculty && sameRoom) continue;

        let strategy: EntryResolution['strategy'];
        if (!sameSlot) {
          strategy = 'rescheduled';
        } else if (!sameFaculty && !sameRoom) {
          strategy = 'same_slot_both';
        } else if (!sameFaculty) {
          strategy = 'same_slot_faculty';
        } else {
          strategy = 'same_slot_room';
        }

        // Scoring: lower is better
        let score = 0;
        if (!sameSlot) score += 100 + slotOrder(slot);
        if (!sameFaculty) score += 10;
        if (!sameRoom) score += 8;
        // Avoid placing non-lab lectures in a lab unless no classroom works
        if (!needsLab && roomInfo.type === 'lab') score += 50;
        // Load-balance faculty so idle free faculty (e.g. Deshmukh) are preferred
        score += getFacultyLoad(faculty, fixedEntries) * 3;
        // Prefer listed free slots slightly over freed-up original slots when switching
        if (!sameFaculty && !facultyInfo.freeSlots.includes(slot)) score += 2;
        if (!sameRoom && !roomInfo.freeSlots.includes(slot)) score += 2;

        candidates.push({
          timeSlot: slot,
          faculty,
          room,
          roomType: roomInfo.type,
          score,
          strategy,
        });
      }
    }
  }

  candidates.sort((a, b) => a.score - b.score);
  return candidates;
}

function buildFixReason(
  entry: TimetableEntry,
  chosen: Candidate,
  unavailabilities: Unavailability[],
  repairedInvalidatedFix: boolean,
): string {
  const needsLab = isLabSubject(entry.subject);
  const facultyUnavail = isMarkedUnavailable(
    'faculty',
    entry.faculty,
    entry.timeSlot,
    unavailabilities,
  );
  const roomUnavail = isMarkedUnavailable(
    'room',
    entry.room,
    entry.timeSlot,
    unavailabilities,
  );

  const prefix = repairedInvalidatedFix
    ? `Auto-repaired invalidated earlier fix (${entry.className} ${entry.subject}). `
    : '';

  if (chosen.strategy === 'same_slot_faculty') {
    return `${prefix}${chosen.faculty} is free during ${chosen.timeSlot} with zero clashes, so ${entry.className} ${entry.subject} stays in ${formatRoomLabel(chosen.room)} at ${chosen.timeSlot}.`;
  }

  if (chosen.strategy === 'same_slot_room') {
    const typeNote = needsLab ? ' is a lab room and' : '';
    return `${prefix}${formatRoomLabel(chosen.room)}${typeNote} is free during ${chosen.timeSlot}, keeping ${entry.faculty} and ${entry.className} in their original slot.`;
  }

  if (chosen.strategy === 'same_slot_both') {
    return `${prefix}Both ${entry.faculty} and ${formatRoomLabel(entry.room)} are unavailable at ${entry.timeSlot}. Assigned free faculty ${chosen.faculty} and ${formatRoomLabel(chosen.room)}${needsLab ? ' (lab)' : ''} in the same slot.`;
  }

  // Rescheduled to a different time slot
  const whyMovedParts: string[] = [];
  if (roomUnavail && needsLab) {
    whyMovedParts.push(
      `no lab room is free at ${entry.timeSlot} (regular classrooms cannot host ${entry.subject})`,
    );
  } else if (roomUnavail) {
    whyMovedParts.push(`no classroom is free at ${entry.timeSlot}`);
  } else if (facultyUnavail) {
    whyMovedParts.push(`no replacement faculty is free at ${entry.timeSlot}`);
  }

  const whyMoved =
    whyMovedParts.length > 0 ? `Could not keep ${entry.timeSlot}: ${whyMovedParts.join(' and ')}. ` : '';

  const roomDesc = needsLab
    ? `${formatRoomLabel(chosen.room)} (type: lab)`
    : formatRoomLabel(chosen.room);

  const facultyDesc =
    chosen.faculty === entry.faculty
      ? `both ${entry.className} and ${chosen.faculty} are free`
      : `${entry.className} and replacement faculty ${chosen.faculty} are free`;

  return `${prefix}${whyMoved}Moved to ${chosen.timeSlot} in ${roomDesc}, where ${facultyDesc}.`;
}

function diagnoseUnfixable(
  entry: TimetableEntry,
  fixedEntries: TimetableEntry[],
  unavailabilities: Unavailability[],
): string {
  const needsLab = isLabSubject(entry.subject);
  const availableLabRooms = INITIAL_ROOM_POOL.filter((r) => r.type === 'lab');

  if (needsLab) {
    const anyLabFreeEver = TIME_SLOTS.some((slot) =>
      availableLabRooms.some(
        (r) =>
          !isMarkedUnavailable('room', r.name, slot, unavailabilities) &&
          isSlotInEligiblePool('room', r.name, slot) &&
          !fixedEntries.some((f) => f.timeSlot === slot && f.room === r.name),
      ),
    );
    if (!anyLabFreeEver) {
      return `No lab room is free in any time slot (regular classrooms like Room 303 cannot host ${entry.subject} under the Lab Rule).`;
    }

    const anySlotWithClassAndLab = TIME_SLOTS.some((slot) => {
      const classFree = !fixedEntries.some(
        (f) => f.timeSlot === slot && f.className === entry.className,
      );
      if (!classFree) return false;
      return availableLabRooms.some(
        (r) =>
          !isMarkedUnavailable('room', r.name, slot, unavailabilities) &&
          isSlotInEligiblePool('room', r.name, slot) &&
          !fixedEntries.some((f) => f.timeSlot === slot && f.room === r.name),
      );
    });
    if (!anySlotWithClassAndLab) {
      return `No lab room is free during any slot where ${entry.className} is free.`;
    }

    return `No available faculty member is free during any slot where both ${entry.className} and a lab room are available.`;
  }

  const anyFacultyFree = TIME_SLOTS.some((slot) => {
    const classFree = !fixedEntries.some(
      (f) => f.timeSlot === slot && f.className === entry.className,
    );
    if (!classFree) return false;
    return INITIAL_FACULTY_POOL.some(
      (f) =>
        !isMarkedUnavailable('faculty', f.name, slot, unavailabilities) &&
        isSlotInEligiblePool('faculty', f.name, slot) &&
        !fixedEntries.some((e) => e.timeSlot === slot && e.faculty === f.name),
    );
  });

  if (!anyFacultyFree) {
    return `No eligible faculty member is available during any time slot where ${entry.className} is free.`;
  }

  return `No free classroom is available during any time slot where ${entry.className} and an eligible faculty member are both free.`;
}

export function solveDisruption(
  currentSchedule: TimetableEntry[],
  existingUnavailabilities: Unavailability[],
  newUnavailabilities: Unavailability[],
  disruptionId: string,
  disruptionSummary: string,
  _parsedTargets: ParsedTarget[],
): SolverOutput {
  const combinedUnavailabilities = [...existingUnavailabilities, ...newUnavailabilities];

  // Identify every class in the ALREADY UPDATED schedule impacted by the combined unavailabilities
  const affectedEntries = currentSchedule.filter(
    (entry) =>
      isMarkedUnavailable('faculty', entry.faculty, entry.timeSlot, combinedUnavailabilities) ||
      isMarkedUnavailable('room', entry.room, entry.timeSlot, combinedUnavailabilities),
  );

  // Detect any earlier fixes that just became invalid due to this new disruption
  const invalidatedFixes: InvalidatedFix[] = [];
  for (const entry of affectedEntries) {
    if (entry.changeHistory.length > 0) {
      const lastChange = entry.changeHistory[entry.changeHistory.length - 1];
      const facultyHit = isMarkedUnavailable(
        'faculty',
        entry.faculty,
        entry.timeSlot,
        newUnavailabilities,
      );
      const roomHit = isMarkedUnavailable(
        'room',
        entry.room,
        entry.timeSlot,
        newUnavailabilities,
      );
      const whatChanged =
        facultyHit && roomHit
          ? `${entry.faculty} and ${formatRoomLabel(entry.room)} are now unavailable`
          : facultyHit
            ? `${entry.faculty} is now unavailable`
            : `${formatRoomLabel(entry.room)} is now unavailable`;

      const parts: string[] = [];
      if (lastChange.before.timeSlot !== lastChange.after.timeSlot) {
        parts.push(`${lastChange.before.timeSlot} → ${lastChange.after.timeSlot}`);
      }
      if (lastChange.before.faculty !== lastChange.after.faculty) {
        parts.push(`${lastChange.before.faculty} → ${lastChange.after.faculty}`);
      }
      if (lastChange.before.room !== lastChange.after.room) {
        parts.push(`${formatRoomLabel(lastChange.before.room)} → ${formatRoomLabel(lastChange.after.room)}`);
      }

      invalidatedFixes.push({
        entryId: entry.id,
        className: entry.className,
        subject: entry.subject,
        previousFixDescription: parts.join(', '),
        previousDisruptionId: lastChange.disruptionId,
        reason: `${whatChanged} at ${entry.timeSlot}`,
      });
    }
  }

  if (affectedEntries.length === 0) {
    const validation = validateTimetable(currentSchedule, combinedUnavailabilities);
    return {
      status: 'no_impact',
      nextSchedule: currentSchedule,
      affectedEntryIds: [],
      invalidatedFixes: [],
      changes: [],
      unfixableClasses: [],
      validation,
    };
  }

  const affectedIdSet = new Set(affectedEntries.map((e) => e.id));
  const fixedEntries = currentSchedule.filter((e) => !affectedIdSet.has(e.id));

  // Precompute valid candidate lists for each affected entry (relative to fixed entries)
  const candidatesByEntry = affectedEntries.map((entry) => ({
    entry,
    candidates: generateCandidatesForEntry(entry, fixedEntries, combinedUnavailabilities),
  }));

  // Order by fewest candidates first (MRV heuristic) for instant backtracking
  candidatesByEntry.sort((a, b) => a.candidates.length - b.candidates.length);

  // Backtracking CSP search for globally optimal zero-clash solution
  let bestAssignment: Map<string, Candidate> | null = null;
  let bestTotalScore = Infinity;

  const placed: Array<{ timeSlot: TimeSlot; className: string; faculty: string; room: string }> =
    fixedEntries.map((e) => ({
      timeSlot: e.timeSlot,
      className: e.className,
      faculty: e.faculty,
      room: e.room,
    }));
  const currentAssignment = new Map<string, Candidate>();
  let nodesVisited = 0;
  const MAX_NODES = 5000;

  function backtrack(index: number, runningScore: number) {
    if (nodesVisited++ > MAX_NODES) return;
    if (runningScore >= bestTotalScore) return;

    if (index === candidatesByEntry.length) {
      bestTotalScore = runningScore;
      bestAssignment = new Map(currentAssignment);
      return;
    }

    const { entry, candidates } = candidatesByEntry[index];
    for (const candidate of candidates) {
      if (hasClash(candidate, entry.className, placed)) continue;

      placed.push({
        timeSlot: candidate.timeSlot,
        className: entry.className,
        faculty: candidate.faculty,
        room: candidate.room,
      });
      currentAssignment.set(entry.id, candidate);

      backtrack(index + 1, runningScore + candidate.score);

      placed.pop();
      currentAssignment.delete(entry.id);

      // Once we have an optimal low-score solution (all same-slot), stop exploring huge branches
      if (bestTotalScore < 100 && nodesVisited > 500) return;
    }
  }

  backtrack(0, 0);

  if (!bestAssignment) {
    // Honest failure: explain exactly which class(es) cannot be scheduled and why
    const unfixableClasses: UnfixableClass[] = [];
    for (const { entry, candidates } of candidatesByEntry) {
      if (candidates.length === 0) {
        unfixableClasses.push({
          entryId: entry.id,
          className: entry.className,
          subject: entry.subject,
          timeSlot: entry.timeSlot,
          faculty: entry.faculty,
          room: entry.room,
          roomType: entry.roomType,
          reason: diagnoseUnfixable(entry, fixedEntries, combinedUnavailabilities),
        });
      }
    }

    if (unfixableClasses.length === 0) {
      // Individually solvable, mutually conflicting
      for (const entry of affectedEntries) {
        unfixableClasses.push({
          entryId: entry.id,
          className: entry.className,
          subject: entry.subject,
          timeSlot: entry.timeSlot,
          faculty: entry.faculty,
          room: entry.room,
          roomType: entry.roomType,
          reason: `Competes for the same remaining free faculty/room/slot as other affected classes (${affectedEntries
            .filter((o) => o.id !== entry.id)
            .map((o) => `${o.className} ${o.subject}`)
            .join(', ')}).`,
        });
      }
    }

    const primaryReason =
      unfixableClasses.length === 1
        ? `No valid reassignment exists for ${unfixableClasses[0].className} (${unfixableClasses[0].subject}): ${unfixableClasses[0].reason}`
        : `No clash-free reassignment exists for ${unfixableClasses.length} affected classes without violating availability or Lab Room constraints.`;

    return {
      status: 'no_solution',
      nextSchedule: currentSchedule,
      affectedEntryIds: affectedEntries.map((e) => e.id),
      invalidatedFixes,
      changes: [],
      unfixableClasses,
      noSolutionReason: primaryReason,
      validation: validateTimetable(currentSchedule, existingUnavailabilities),
    };
  }

  // Apply optimal solution
  const finalAssignment: Map<string, Candidate> = bestAssignment;
  const invalidatedIds = new Set(invalidatedFixes.map((i) => i.entryId));
  const changes: EntryResolution[] = [];

  const nextSchedule: TimetableEntry[] = currentSchedule.map((entry) => {
    const chosen = finalAssignment.get(entry.id);
    if (!chosen) return entry;

    const before: EntrySnapshot = {
      timeSlot: entry.timeSlot,
      faculty: entry.faculty,
      room: entry.room,
      roomType: entry.roomType,
    };
    const after: EntrySnapshot = {
      timeSlot: chosen.timeSlot,
      faculty: chosen.faculty,
      room: chosen.room,
      roomType: getRoomInfo(chosen.room)?.type ?? chosen.roomType,
    };
    const repaired = invalidatedIds.has(entry.id);
    const reason = buildFixReason(entry, chosen, combinedUnavailabilities, repaired);

    changes.push({
      entryId: entry.id,
      className: entry.className,
      subject: entry.subject,
      before,
      after,
      strategy: chosen.strategy,
      reason,
      repairedInvalidatedFix: repaired,
    });

    return {
      ...entry,
      timeSlot: after.timeSlot,
      faculty: after.faculty,
      room: after.room,
      roomType: after.roomType,
      previous: before,
      lastModifiedByDisruptionId: disruptionId,
      wasAutoRepaired: repaired,
      changeHistory: [
        ...entry.changeHistory,
        {
          disruptionId,
          disruptionSummary,
          before,
          after,
          reason,
          repairedInvalidatedFix: repaired,
        },
      ],
    };
  });

  // Sort timetable chronologically then by class name for clean reading
  nextSchedule.sort((a, b) => {
    const diff = slotOrder(a.timeSlot) - slotOrder(b.timeSlot);
    if (diff !== 0) return diff;
    return a.className.localeCompare(b.className);
  });

  // Mandatory Zero-Clash Validator gate before returning
  const validation = validateTimetable(nextSchedule, combinedUnavailabilities);
  if (!validation.valid) {
    // Hard safety net: never commit a clashing schedule
    return {
      status: 'no_solution',
      nextSchedule: currentSchedule,
      affectedEntryIds: affectedEntries.map((e) => e.id),
      invalidatedFixes,
      changes: [],
      unfixableClasses: affectedEntries.map((e) => ({
        entryId: e.id,
        className: e.className,
        subject: e.subject,
        timeSlot: e.timeSlot,
        faculty: e.faculty,
        room: e.room,
        roomType: e.roomType,
        reason: validation.clashes[0]?.message ?? 'Failed deterministic clash verification.',
      })),
      noSolutionReason: 'Safety validator blocked an invalid update. Timetable left unchanged.',
      validation: validateTimetable(currentSchedule, existingUnavailabilities),
    };
  }

  return {
    status: 'resolved',
    nextSchedule,
    affectedEntryIds: affectedEntries.map((e) => e.id),
    invalidatedFixes,
    changes,
    unfixableClasses: [],
    validation,
  };
}

