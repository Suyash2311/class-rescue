import { TIME_SLOTS } from '../data/initialData.ts';
import type { TimeSlot } from '../types/timetable.ts';

export const SLOT_HOURS: Record<TimeSlot, { start: number; end: number }> = {
  '10–11': { start: 10, end: 11 },
  '11–12': { start: 11, end: 12 },
  '12–1': { start: 12, end: 13 },
};

export function slotOrder(slot: TimeSlot): number {
  return TIME_SLOTS.indexOf(slot);
}

export function normalizeSlotToken(token: string): TimeSlot | null {
  const cleaned = token
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/to/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/:00/g, '')
    .replace(/am|pm/g, '');

  if (cleaned === '10-11') return '10–11';
  if (cleaned === '11-12') return '11–12';
  if (cleaned === '12-1' || cleaned === '12-13') return '12–1';
  return null;
}

export function formatSlotList(slots: TimeSlot[]): string {
  const sorted = [...new Set(slots)].sort((a, b) => slotOrder(a) - slotOrder(b));
  if (sorted.length === 0) return 'none';
  if (sorted.length === TIME_SLOTS.length) return 'all day (10–1)';
  if (
    sorted.length === 2 &&
    slotOrder(sorted[1]) === slotOrder(sorted[0]) + 1
  ) {
    const start = SLOT_HOURS[sorted[0]].start;
    const end = SLOT_HOURS[sorted[1]].end;
    const endLabel = end > 12 ? end - 12 : end;
    return `${start}–${endLabel}`;
  }
  return sorted.join(', ');
}

export function formatRoomLabel(room: string): string {
  if (/^lab\b/i.test(room)) return room;
  return `Room ${room}`;
}

export function formatFaculty(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return name;
  if (/\b(sir|ma'?am|madam|prof\.?)\b/i.test(trimmed)) return trimmed;
  return `${trimmed} Sir`;
}

const KNOWN_FACULTY_MENTION_RE =
  /\b(Patil|Joshi|Deshmukh|Kulkarni)\b(?!\s+(?:Sir|Ma'?am|Madam|Prof\.?)\b)/gi;

export function formatFacultyMentions(text: string): string {
  return text.replace(KNOWN_FACULTY_MENTION_RE, (match) => formatFaculty(match));
}

export function isLabSubject(subject: string): boolean {
  return /\blab\b/i.test(subject);
}

export function formatTimestamp(date: Date = new Date()): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

