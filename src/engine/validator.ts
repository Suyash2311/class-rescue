import {
  FACULTY_INITIAL_SLOTS,
  INITIAL_FACULTY_POOL,
  INITIAL_ROOM_POOL,
  ROOM_INITIAL_SLOTS,
} from '../data/initialData.ts';
import type {
  ClashIssue,
  ResourceKind,
  RoomInfo,
  TimeSlot,
  TimetableEntry,
  Unavailability,
  ValidationResult,
} from '../types/timetable.ts';
import { formatRoomLabel, isLabSubject } from './timeUtils.ts';

const FACULTY_MAP = new Map(INITIAL_FACULTY_POOL.map((f) => [f.name, f]));
const ROOM_MAP = new Map(INITIAL_ROOM_POOL.map((r) => [r.name, r]));

export function getRoomInfo(roomName: string): RoomInfo | undefined {
  return ROOM_MAP.get(roomName);
}

export function getEligibleSlots(
  kind: ResourceKind,
  name: string,
): { listedFree: TimeSlot[]; initialAssigned: TimeSlot[]; allEligible: TimeSlot[] } {
  const listedFree =
    kind === 'faculty'
      ? (FACULTY_MAP.get(name)?.freeSlots ?? [])
      : (ROOM_MAP.get(name)?.freeSlots ?? []);
  const initialAssigned =
    kind === 'faculty'
      ? (FACULTY_INITIAL_SLOTS[name] ?? [])
      : (ROOM_INITIAL_SLOTS[name] ?? []);
  const allEligible = Array.from(new Set([...listedFree, ...initialAssigned]));
  return { listedFree, initialAssigned, allEligible };
}

export function isMarkedUnavailable(
  kind: ResourceKind,
  name: string,
  slot: TimeSlot,
  unavailabilities: Unavailability[],
): boolean {
  return unavailabilities.some(
    (u) =>
      u.resourceKind === kind &&
      u.resourceName.toLowerCase() === name.toLowerCase() &&
      u.slots.includes(slot),
  );
}

export function isSlotInEligiblePool(
  kind: ResourceKind,
  name: string,
  slot: TimeSlot,
): boolean {
  return getEligibleSlots(kind, name).allEligible.includes(slot);
}

/**
 * Deterministic Zero-Clash Validator.
 * Verifies:
 *  1. No faculty teaches two classes in the same slot.
 *  2. No student class (e.g. SY-A, SY-B) has two lectures in the same slot.
 *  3. No room hosts two classes in the same slot.
 *  4. Lab Rule: any subject containing "Lab" MUST be in a room of type `lab`.
 *  5. No faculty or room is used when marked unavailable.
 *  6. Every faculty or room is only used within its listed free periods
 *     (or its freed-up initial timetable slot).
 */
export function validateTimetable(
  schedule: TimetableEntry[],
  unavailabilities: Unavailability[] = [],
): ValidationResult {
  const clashes: ClashIssue[] = [];

  const bySlot = new Map<TimeSlot, TimetableEntry[]>();
  for (const entry of schedule) {
    const list = bySlot.get(entry.timeSlot) ?? [];
    list.push(entry);
    bySlot.set(entry.timeSlot, list);
  }

  for (const [slot, entries] of bySlot.entries()) {
    // 1. Faculty clashes
    const facultyGroups = new Map<string, TimetableEntry[]>();
    // 2. Class clashes
    const classGroups = new Map<string, TimetableEntry[]>();
    // 3. Room clashes
    const roomGroups = new Map<string, TimetableEntry[]>();

    for (const e of entries) {
      facultyGroups.set(e.faculty, [...(facultyGroups.get(e.faculty) ?? []), e]);
      classGroups.set(e.className, [...(classGroups.get(e.className) ?? []), e]);
      roomGroups.set(e.room, [...(roomGroups.get(e.room) ?? []), e]);
    }

    for (const [faculty, group] of facultyGroups.entries()) {
      if (group.length > 1) {
        clashes.push({
          type: 'faculty_clash',
          severity: 'error',
          timeSlot: slot,
          entryIds: group.map((g) => g.id),
          message: `Faculty clash: ${faculty} is double-booked at ${slot} (${group.map((g) => `${g.className} ${g.subject}`).join(' & ')}).`,
        });
      }
    }

    for (const [className, group] of classGroups.entries()) {
      if (group.length > 1) {
        clashes.push({
          type: 'class_clash',
          severity: 'error',
          timeSlot: slot,
          entryIds: group.map((g) => g.id),
          message: `Class clash: ${className} has multiple classes at ${slot} (${group.map((g) => g.subject).join(' & ')}).`,
        });
      }
    }

    for (const [room, group] of roomGroups.entries()) {
      if (group.length > 1) {
        clashes.push({
          type: 'room_clash',
          severity: 'error',
          timeSlot: slot,
          entryIds: group.map((g) => g.id),
          message: `Room clash: ${formatRoomLabel(room)} is double-booked at ${slot} (${group.map((g) => `${g.className} ${g.subject}`).join(' & ')}).`,
        });
      }
    }
  }

  for (const entry of schedule) {
    // 4. Lab Rule
    const roomInfo = getRoomInfo(entry.room);
    if (!roomInfo) {
      clashes.push({
        type: 'outside_free_period',
        severity: 'error',
        timeSlot: entry.timeSlot,
        entryIds: [entry.id],
        message: `Unknown room "${entry.room}" assigned to ${entry.className} ${entry.subject}.`,
      });
    } else if (isLabSubject(entry.subject) && roomInfo.type !== 'lab') {
      clashes.push({
        type: 'lab_rule',
        severity: 'error',
        timeSlot: entry.timeSlot,
        entryIds: [entry.id],
        message: `Lab rule violation: ${entry.className} ${entry.subject} at ${entry.timeSlot} is assigned to ${formatRoomLabel(entry.room)} (classroom). Must use a lab.`,
      });
    }

    // 5. Marked unavailable check
    if (isMarkedUnavailable('faculty', entry.faculty, entry.timeSlot, unavailabilities)) {
      clashes.push({
        type: 'unavailable_resource',
        severity: 'error',
        timeSlot: entry.timeSlot,
        entryIds: [entry.id],
        message: `${entry.faculty} is marked unavailable during ${entry.timeSlot} (${entry.className} ${entry.subject}).`,
      });
    }
    if (isMarkedUnavailable('room', entry.room, entry.timeSlot, unavailabilities)) {
      clashes.push({
        type: 'unavailable_resource',
        severity: 'error',
        timeSlot: entry.timeSlot,
        entryIds: [entry.id],
        message: `${formatRoomLabel(entry.room)} is marked unavailable during ${entry.timeSlot} (${entry.className} ${entry.subject}).`,
      });
    }

    // 6. Listed free periods (or freed-up initial slot) check
    if (!FACULTY_MAP.has(entry.faculty)) {
      clashes.push({
        type: 'outside_free_period',
        severity: 'error',
        timeSlot: entry.timeSlot,
        entryIds: [entry.id],
        message: `Unknown faculty "${entry.faculty}" assigned to ${entry.className} ${entry.subject}.`,
      });
    } else if (!isSlotInEligiblePool('faculty', entry.faculty, entry.timeSlot)) {
      clashes.push({
        type: 'outside_free_period',
        severity: 'error',
        timeSlot: entry.timeSlot,
        entryIds: [entry.id],
        message: `${entry.faculty} is not listed as free during ${entry.timeSlot} for ${entry.className} ${entry.subject}.`,
      });
    }

    if (roomInfo && !isSlotInEligiblePool('room', entry.room, entry.timeSlot)) {
      clashes.push({
        type: 'outside_free_period',
        severity: 'error',
        timeSlot: entry.timeSlot,
        entryIds: [entry.id],
        message: `${formatRoomLabel(entry.room)} is not listed as free during ${entry.timeSlot} for ${entry.className} ${entry.subject}.`,
      });
    }
  }

  return {
    valid: clashes.length === 0,
    clashes,
    checkedEntries: schedule.length,
  };
}

export type SlotResourceStatus = 'free' | 'assigned' | 'unavailable' | 'not_free';

export interface ResourceSlotView {
  slot: TimeSlot;
  status: SlotResourceStatus;
  detail?: string;
}

export interface ResourceAvailabilityRow {
  name: string;
  kind: ResourceKind;
  roomType?: 'classroom' | 'lab';
  slots: ResourceSlotView[];
  freeCount: number;
}

export function computeFreeResourcesView(
  schedule: TimetableEntry[],
  unavailabilities: Unavailability[],
  allSlots: TimeSlot[],
): { faculty: ResourceAvailabilityRow[]; rooms: ResourceAvailabilityRow[] } {
  const facultyRows: ResourceAvailabilityRow[] = INITIAL_FACULTY_POOL.map((f) => {
    const slots: ResourceSlotView[] = allSlots.map((slot) => {
      const assigned = schedule.find((e) => e.faculty === f.name && e.timeSlot === slot);
      const unavailable = isMarkedUnavailable('faculty', f.name, slot, unavailabilities);
      const eligible = isSlotInEligiblePool('faculty', f.name, slot);

      if (unavailable) {
        return {
          slot,
          status: 'unavailable',
          detail: assigned ? `Unavailable (impacts ${assigned.className})` : 'Marked unavailable',
        };
      }
      if (assigned) {
        return {
          slot,
          status: 'assigned',
          detail: `${assigned.className} · ${assigned.subject} (${formatRoomLabel(assigned.room)})`,
        };
      }
      if (eligible) {
        const isFreedUp = !f.freeSlots.includes(slot);
        return {
          slot,
          status: 'free',
          detail: isFreedUp ? 'Freed-up slot (available)' : 'Listed free period',
        };
      }
      return { slot, status: 'not_free', detail: 'Not listed as free' };
    });

    return {
      name: f.name,
      kind: 'faculty',
      slots,
      freeCount: slots.filter((s) => s.status === 'free').length,
    };
  });

  const roomRows: ResourceAvailabilityRow[] = INITIAL_ROOM_POOL.map((r) => {
    const slots: ResourceSlotView[] = allSlots.map((slot) => {
      const assigned = schedule.find((e) => e.room === r.name && e.timeSlot === slot);
      const unavailable = isMarkedUnavailable('room', r.name, slot, unavailabilities);
      const eligible = isSlotInEligiblePool('room', r.name, slot);

      if (unavailable) {
        return {
          slot,
          status: 'unavailable',
          detail: assigned ? `Unavailable (impacts ${assigned.className})` : 'Marked unavailable',
        };
      }
      if (assigned) {
        return {
          slot,
          status: 'assigned',
          detail: `${assigned.className} · ${assigned.subject} (${assigned.faculty})`,
        };
      }
      if (eligible) {
        const isFreedUp = !r.freeSlots.includes(slot);
        return {
          slot,
          status: 'free',
          detail: isFreedUp ? 'Freed-up room (available)' : 'Listed free period',
        };
      }
      return { slot, status: 'not_free', detail: 'Not listed as free' };
    });

    return {
      name: r.name,
      kind: 'room',
      roomType: r.type,
      slots,
      freeCount: slots.filter((s) => s.status === 'free').length,
    };
  });

  return { faculty: facultyRows, rooms: roomRows };
}

