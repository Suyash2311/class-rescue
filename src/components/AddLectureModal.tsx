import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertOctagon, Plus, ShieldCheck, X } from 'lucide-react';
import {
  INITIAL_FACULTY_POOL,
  INITIAL_ROOM_POOL,
  TIME_SLOTS,
} from '../data/initialData.ts';
import {
  createId,
  formatFaculty,
  formatRoomLabel,
  isLabSubject,
} from '../engine/timeUtils.ts';
import { validateTimetable } from '../engine/validator.ts';
import type {
  RoomType,
  TimeSlot,
  TimetableEntry,
  Unavailability,
} from '../types/timetable.ts';

interface AddLectureModalProps {
  open: boolean;
  schedule: TimetableEntry[];
  unavailabilities: Unavailability[];
  onAdd: (entry: TimetableEntry) => void;
  onClose: () => void;
}

const DEFAULT_CLASSES = ['SY-A', 'SY-B'];

export function AddLectureModal({
  open,
  schedule,
  unavailabilities,
  onAdd,
  onClose,
}: AddLectureModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [timeSlot, setTimeSlot] = useState<TimeSlot>('12–1');
  const [className, setClassName] = useState('SY-A');
  const [subject, setSubject] = useState('');
  const [faculty, setFaculty] = useState('Deshmukh');
  const [room, setRoom] = useState('303');
  const [roomType, setRoomType] = useState<RoomType>('classroom');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeSlot('12–1');
      setClassName('SY-A');
      setSubject('');
      setFaculty('Deshmukh');
      setRoom('303');
      setRoomType('classroom');
    }
  }, [open]);

  const handleRoomChange = (nextRoom: string) => {
    setRoom(nextRoom);
    const info = INITIAL_ROOM_POOL.find((r) => r.name === nextRoom);
    if (info) {
      setRoomType(info.type);
    }
  };

  const handleSubjectChange = (nextSubject: string) => {
    setSubject(nextSubject);
    if (isLabSubject(nextSubject) && roomType !== 'lab') {
      const labRoom = INITIAL_ROOM_POOL.find((r) => r.type === 'lab');
      if (labRoom) {
        setRoom(labRoom.name);
        setRoomType('lab');
      }
    }
  };

  const trimmedClass = className.trim();
  const trimmedSubject = subject.trim();

  const candidateEntry: TimetableEntry = useMemo(
    () => ({
      id: 'preview-new-lecture',
      timeSlot,
      className: trimmedClass || 'SY-A',
      subject: trimmedSubject || 'Lecture',
      faculty,
      room,
      roomType,
      original: { timeSlot, faculty, room, roomType },
      previous: null,
      lastModifiedByDisruptionId: null,
      wasAutoRepaired: false,
      changeHistory: [],
    }),
    [timeSlot, trimmedClass, trimmedSubject, faculty, room, roomType],
  );

  const liveCheck = useMemo(() => {
    const result = validateTimetable([...schedule, candidateEntry], unavailabilities);
    const extraErrors: string[] = [];

    const roomInfo = INITIAL_ROOM_POOL.find((r) => r.name === room);
    if (roomInfo && roomInfo.type !== roomType) {
      extraErrors.push(
        `${formatRoomLabel(room)} is actually a ${roomInfo.type}, not a ${roomType}.`,
      );
    }
    if (isLabSubject(trimmedSubject) && roomType !== 'lab') {
      extraErrors.push(
        `Lab Rule: "${trimmedSubject}" must be assigned to a room of type "lab".`,
      );
    }

    const uniqueMessages = Array.from(
      new Set([...extraErrors, ...result.clashes.map((c) => c.message)]),
    );
    return {
      valid: uniqueMessages.length === 0,
      errors: uniqueMessages,
    };
  }, [schedule, candidateEntry, unavailabilities, room, roomType, trimmedSubject]);

  const canSubmit = liveCheck.valid && trimmedClass.length > 0 && trimmedSubject.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    onAdd({
      id: createId('cls'),
      timeSlot,
      className: trimmedClass,
      subject: trimmedSubject,
      faculty,
      room,
      roomType,
      original: { timeSlot, faculty, room, roomType },
      previous: null,
      lastModifiedByDisruptionId: null,
      wasAutoRepaired: false,
      changeHistory: [],
    });
    onClose();
  };

  const fieldClass =
    'w-full rounded-xl border border-line bg-canvas/70 px-3 py-2 text-xs text-ink outline-none transition focus:border-brand focus:bg-surface focus:ring-3 focus:ring-brand/15';

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="add-lecture-title"
    >
      <div className="rounded-2xl border border-line bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-line bg-brand-soft text-brand">
              <Plus className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 id="add-lecture-title" className="text-sm font-semibold text-ink">
                Add New Lecture
              </h2>
              <p className="text-xs text-ink-muted">
                Validated live against clashes, availability &amp; the Lab Rule
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-ink-muted transition hover:bg-surface-subtle hover:text-ink"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="block text-xs font-medium text-ink">Time Slot</span>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value as TimeSlot)}
                className={`${fieldClass} font-mono`}
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-medium text-ink">Class</span>
              <input
                type="text"
                list="class-suggestions"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="e.g. SY-A"
                className={`${fieldClass} font-mono`}
              />
              <datalist id="class-suggestions">
                {DEFAULT_CLASSES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block text-xs font-medium text-ink">Subject</span>
            <input
              type="text"
              value={subject}
              onChange={(e) => handleSubjectChange(e.target.value)}
              placeholder='e.g. OS, CN, or "CN Lab" (auto-selects lab room)'
              className={`${fieldClass} placeholder:text-ink-muted`}
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="block text-xs font-medium text-ink">Faculty</span>
              <select
                value={faculty}
                onChange={(e) => setFaculty(e.target.value)}
                className={fieldClass}
              >
                {INITIAL_FACULTY_POOL.map((f) => (
                  <option key={f.name} value={f.name}>
                    {formatFaculty(f.name)}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-medium text-ink">Room</span>
              <select
                value={room}
                onChange={(e) => handleRoomChange(e.target.value)}
                className={`${fieldClass} font-mono`}
              >
                {INITIAL_ROOM_POOL.map((r) => (
                  <option key={r.name} value={r.name}>
                    {formatRoomLabel(r.name)} ({r.type})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-medium text-ink">Room Type</span>
              <select
                value={roomType}
                onChange={(e) => setRoomType(e.target.value as RoomType)}
                className={`${fieldClass} capitalize`}
              >
                <option value="classroom">Classroom</option>
                <option value="lab">Lab</option>
              </select>
            </label>
          </div>

          {liveCheck.valid ? (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="font-semibold text-emerald-950 dark:text-emerald-200">
                  0 Clashes — Ready to add
                </p>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300/90">
                  {trimmedSubject
                    ? `${trimmedClass || 'SY-A'} · ${trimmedSubject} at ${timeSlot} with ${formatFaculty(faculty)} in ${formatRoomLabel(room)}.`
                    : 'Enter a subject name to enable saving.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-200">
              <div className="flex items-center gap-1.5 font-semibold text-rose-950 dark:text-rose-200">
                <AlertOctagon className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                Cannot save — {liveCheck.errors.length}{' '}
                {liveCheck.errors.length === 1 ? 'conflict' : 'conflicts'} detected
              </div>
              <ul className="list-disc space-y-0.5 pl-5 text-[11px] text-rose-700 dark:text-rose-300">
                {liveCheck.errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink-secondary transition hover:bg-surface-subtle hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45 dark:text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Lecture
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
