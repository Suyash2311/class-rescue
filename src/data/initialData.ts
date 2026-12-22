import type { FacultyInfo, RoomInfo, TimeSlot, TimetableEntry } from '../types/timetable.ts';

export const TIME_SLOTS: TimeSlot[] = ['10–11', '11–12', '12–1'];

export const INITIAL_FACULTY_POOL: FacultyInfo[] = [
  { name: 'Patil', freeSlots: [] },
  { name: 'Joshi', freeSlots: ['10–11', '11–12'] },
  { name: 'Deshmukh', freeSlots: ['11–12', '12–1'] },
  { name: 'Kulkarni', freeSlots: ['12–1'] },
];

export const INITIAL_ROOM_POOL: RoomInfo[] = [
  { name: '301', type: 'classroom', freeSlots: [] },
  { name: '302', type: 'classroom', freeSlots: [] },
  { name: '303', type: 'classroom', freeSlots: ['10–11', '11–12', '12–1'] },
  { name: 'Lab 1', type: 'lab', freeSlots: ['12–1'] },
  { name: 'Lab 2', type: 'lab', freeSlots: [] },
];

function makeEntry(
  id: string,
  timeSlot: TimeSlot,
  className: string,
  subject: string,
  faculty: string,
  room: string,
  roomType: 'classroom' | 'lab',
): TimetableEntry {
  return {
    id,
    timeSlot,
    className,
    subject,
    faculty,
    room,
    roomType,
    original: { timeSlot, faculty, room, roomType },
    previous: null,
    lastModifiedByDisruptionId: null,
    wasAutoRepaired: false,
    changeHistory: [],
  };
}

export function createInitialTimetable(): TimetableEntry[] {
  return [
    makeEntry('cls-1', '10–11', 'SY-A', 'DSA', 'Patil', '301', 'classroom'),
    makeEntry('cls-2', '11–12', 'SY-A', 'DBMS Lab', 'Kulkarni', 'Lab 2', 'lab'),
    makeEntry('cls-3', '11–12', 'SY-B', 'DSA', 'Patil', '302', 'classroom'),
    makeEntry('cls-4', '12–1', 'SY-B', 'Maths', 'Joshi', '302', 'classroom'),
  ];
}

export const INITIAL_TIMETABLE_BASELINE = createInitialTimetable();

export const FACULTY_INITIAL_SLOTS: Record<string, TimeSlot[]> = (() => {
  const map: Record<string, TimeSlot[]> = {};
  for (const f of INITIAL_FACULTY_POOL) map[f.name] = [];
  for (const entry of INITIAL_TIMETABLE_BASELINE) {
    if (!map[entry.faculty]) map[entry.faculty] = [];
    if (!map[entry.faculty].includes(entry.timeSlot)) {
      map[entry.faculty].push(entry.timeSlot);
    }
  }
  return map;
})();

export const ROOM_INITIAL_SLOTS: Record<string, TimeSlot[]> = (() => {
  const map: Record<string, TimeSlot[]> = {};
  for (const r of INITIAL_ROOM_POOL) map[r.name] = [];
  for (const entry of INITIAL_TIMETABLE_BASELINE) {
    if (!map[entry.room]) map[entry.room] = [];
    if (!map[entry.room].includes(entry.timeSlot)) {
      map[entry.room].push(entry.timeSlot);
    }
  }
  return map;
})();

export interface QuickDemoPrompt {
  id: string;
  label: string;
  subtitle: string;
  text: string;
  tone: 'indigo' | 'amber' | 'slate' | 'rose';
}

export const QUICK_DEMO_PROMPTS: QuickDemoPrompt[] = [
  {
    id: 'demo-patil',
    label: 'Patil leave after 11',
    subtitle: 'Same-slot replacement',
    text: 'Patil sir is on leave after 11',
    tone: 'indigo',
  },
  {
    id: 'demo-lab2',
    label: 'Lab 2 down today',
    subtitle: 'Lab rule + reschedule',
    text: 'Lab 2 PCs are down today',
    tone: 'amber',
  },
  {
    id: 'demo-ambiguous',
    label: 'Ambiguous request',
    subtitle: 'Triggers clarification',
    text: 'Patil sir is busy',
    tone: 'slate',
  },
  {
    id: 'demo-impossible',
    label: 'Both labs down',
    subtitle: 'Honest no-solution',
    text: 'Lab 1 and Lab 2 are down today',
    tone: 'rose',
  },
];

