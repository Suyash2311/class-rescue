export type TimeSlot = '10–11' | '11–12' | '12–1';

export type RoomType = 'classroom' | 'lab';

export type ResourceKind = 'faculty' | 'room';

export interface RoomInfo {
  name: string;
  type: RoomType;
  freeSlots: TimeSlot[];
}

export interface FacultyInfo {
  name: string;
  freeSlots: TimeSlot[];
}

export interface EntrySnapshot {
  timeSlot: TimeSlot;
  faculty: string;
  room: string;
  roomType: RoomType;
}

export interface EntryChangeRecord {
  disruptionId: string;
  disruptionSummary: string;
  before: EntrySnapshot;
  after: EntrySnapshot;
  reason: string;
  repairedInvalidatedFix: boolean;
}

export interface TimetableEntry {
  id: string;
  timeSlot: TimeSlot;
  className: string;
  subject: string;
  faculty: string;
  room: string;
  roomType: RoomType;
  /** Baseline entry from initial preloaded timetable */
  original: EntrySnapshot;
  /** Snapshot immediately before the most recent change to this entry */
  previous: EntrySnapshot | null;
  /** Latest disruption ID that modified this entry (for highlighting) */
  lastModifiedByDisruptionId: string | null;
  /** Whether the latest change was an auto-repair of an invalidated earlier fix */
  wasAutoRepaired: boolean;
  /** Full change history for this specific class entry */
  changeHistory: EntryChangeRecord[];
}

export interface Unavailability {
  id: string;
  resourceKind: ResourceKind;
  resourceName: string;
  slots: TimeSlot[];
  rawPhrase: string;
  reason?: string;
  disruptionId: string;
  createdAt: string;
}

export interface ParsedTarget {
  resourceKind: ResourceKind;
  resourceName: string;
  slots: TimeSlot[];
  reason?: string;
}

export type ParseResult =
  | {
      kind: 'ok';
      targets: ParsedTarget[];
      source: 'gemini' | 'local';
      rawText: string;
      timePhrase?: string;
      summary: string;
    }
  | {
      kind: 'clarify';
      question: string;
      missingFields: string[];
      suggestions: string[];
      source: 'gemini' | 'local';
      rawText: string;
    };

export interface ClashIssue {
  type:
    | 'faculty_clash'
    | 'class_clash'
    | 'room_clash'
    | 'lab_rule'
    | 'unavailable_resource'
    | 'outside_free_period';
  severity: 'error';
  timeSlot: TimeSlot;
  entryIds: string[];
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  clashes: ClashIssue[];
  checkedEntries: number;
}

export interface InvalidatedFix {
  entryId: string;
  className: string;
  subject: string;
  previousFixDescription: string;
  previousDisruptionId: string;
  reason: string;
}

export interface EntryResolution {
  entryId: string;
  className: string;
  subject: string;
  before: EntrySnapshot;
  after: EntrySnapshot;
  strategy: 'same_slot_faculty' | 'same_slot_room' | 'same_slot_both' | 'rescheduled';
  reason: string;
  repairedInvalidatedFix: boolean;
}

export interface UnfixableClass {
  entryId: string;
  className: string;
  subject: string;
  timeSlot: TimeSlot;
  faculty: string;
  room: string;
  roomType: RoomType;
  reason: string;
}

export type ResolutionStatus = 'resolved' | 'no_impact' | 'no_solution' | 'clarify';

export interface ResolutionOutcome {
  disruptionId: string;
  rawInput: string;
  status: ResolutionStatus;
  source: 'gemini' | 'local';
  timestamp: string;
  summary: string;
  clarifyingQuestion?: string;
  clarifyingSuggestions?: string[];
  parsedTargets: ParsedTarget[];
  affectedEntryIds: string[];
  invalidatedFixes: InvalidatedFix[];
  changes: EntryResolution[];
  unfixableClasses: UnfixableClass[];
  noSolutionReason?: string;
  notice?: string;
  noticeSource?: 'gemini' | 'local';
  validation: ValidationResult;
}

export interface DisruptionHistoryItem {
  id: string;
  index: number;
  timestamp: string;
  rawInput: string;
  status: Exclude<ResolutionStatus, 'clarify'>;
  summary: string;
  parsedTargets: ParsedTarget[];
  changes: EntryResolution[];
  invalidatedFixes: InvalidatedFix[];
  unfixableClasses: UnfixableClass[];
  source: 'gemini' | 'local';
}

export interface AppSnapshot {
  schedule: TimetableEntry[];
  unavailabilities: Unavailability[];
  history: DisruptionHistoryItem[];
  lastOutcome: ResolutionOutcome | null;
}

