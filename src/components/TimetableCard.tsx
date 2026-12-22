import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Download,
  FlaskConical,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { TIME_SLOTS } from '../data/initialData.ts';
import type { TimetableEntry } from '../types/timetable.ts';
import { formatFaculty, formatRoomLabel, isLabSubject } from '../engine/timeUtils.ts';

interface TimetableCardProps {
  schedule: TimetableEntry[];
  latestDisruptionId: string | null;
  highlightedUnfixableIds: Set<string>;
  onOpenAddLecture: () => void;
}

function getEntryStatusLabel(
  entry: TimetableEntry,
  isLatestChange: boolean,
  isEarlierChange: boolean,
  isUnfixable: boolean,
  timeChanged: boolean,
): string {
  if (isUnfixable) return 'Needs Review';
  if (isLatestChange && entry.wasAutoRepaired) return 'Auto-Repaired';
  if (isLatestChange && timeChanged) return 'Rescheduled';
  if (isLatestChange) return 'Reassigned';
  if (isEarlierChange) return 'Preserved Fix';
  return 'On Schedule';
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function TimetableCard({
  schedule,
  latestDisruptionId,
  highlightedUnfixableIds,
  onOpenAddLecture,
}: TimetableCardProps) {
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const modifiedCount = schedule.filter((e) => e.changeHistory.length > 0).length;
  const latestChangedCount = latestDisruptionId
    ? schedule.filter((e) => e.lastModifiedByDisruptionId === latestDisruptionId).length
    : 0;

  const classColumns = useMemo(() => {
    const cols = new Set<string>(['SY-A', 'SY-B']);
    for (const e of schedule) cols.add(e.className);
    return Array.from(cols).sort();
  }, [schedule]);

  const handleExportCsv = () => {
    const headers = ['Time', 'Class', 'Subject', 'Faculty', 'Room', 'Room Type', 'Status'];
    const rows = schedule.map((entry) => {
      const isLatestChange =
        latestDisruptionId !== null &&
        entry.lastModifiedByDisruptionId === latestDisruptionId &&
        entry.previous !== null;
      const isEarlierChange = !isLatestChange && entry.changeHistory.length > 0;
      const isUnfixable = highlightedUnfixableIds.has(entry.id);
      const timeChanged = isLatestChange && entry.previous!.timeSlot !== entry.timeSlot;
      const status = getEntryStatusLabel(
        entry,
        isLatestChange,
        isEarlierChange,
        isUnfixable,
        timeChanged,
      );
      return [
        entry.timeSlot,
        entry.className,
        entry.subject,
        formatFaculty(entry.faculty),
        formatRoomLabel(entry.room),
        entry.roomType,
        status,
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'classrescue-timetable.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface transition-colors">
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-line bg-brand-soft text-brand">
            <CalendarClock className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-ink">
                Today&apos;s Live Timetable
              </h2>
              {latestChangedCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-brand-line bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand">
                  <Sparkles className="h-2.5 w-2.5" />
                  <span className="font-mono">{latestChangedCount}</span> updated
                </span>
              )}
              {modifiedCount > 0 && modifiedCount !== latestChangedCount && (
                <span className="inline-flex items-center rounded-full border border-line bg-surface-subtle px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                  <span className="mr-1 font-mono">{modifiedCount}</span> modified
                </span>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              <span className="font-mono">{schedule.length}</span> scheduled sessions · Lab Rule
              enforced
            </p>
          </div>
        </div>

        {/* Toolbar Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Table / Grid Segmented Toggle */}
          <div
            className="inline-flex rounded-lg border border-line bg-surface-subtle p-0.5"
            role="group"
            aria-label="Timetable view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                viewMode === 'table'
                  ? 'bg-surface text-brand shadow-xs ring-1 ring-line'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                viewMode === 'grid'
                  ? 'bg-surface text-brand shadow-xs ring-1 ring-line'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenAddLecture}
            className="inline-flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-hover dark:text-slate-950"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Lecture
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-surface-subtle hover:text-ink"
            title="Download updated timetable as classrescue-timetable.csv"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Table View */}
      {viewMode === 'table' && (
        <div className="overflow-x-auto nice-scroll">
          <table className="w-full min-w-[600px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-surface-subtle/75 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-2.5 pl-5">Time</th>
                <th className="px-4 py-2.5">Class</th>
                <th className="px-4 py-2.5">Subject</th>
                <th className="px-4 py-2.5">Faculty</th>
                <th className="px-4 py-2.5">Room</th>
                <th className="px-4 py-2.5 pr-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {schedule.map((entry) => {
                const isLatestChange =
                  latestDisruptionId !== null &&
                  entry.lastModifiedByDisruptionId === latestDisruptionId &&
                  entry.previous !== null;
                const isEarlierChange = !isLatestChange && entry.changeHistory.length > 0;
                const isUnfixable = highlightedUnfixableIds.has(entry.id);
                const needsLab = isLabSubject(entry.subject);

                const timeChanged = isLatestChange && entry.previous!.timeSlot !== entry.timeSlot;
                const facultyChanged = isLatestChange && entry.previous!.faculty !== entry.faculty;
                const roomChanged = isLatestChange && entry.previous!.room !== entry.room;

                const rowClass = isUnfixable
                  ? 'bg-rose-50/75 transition-colors dark:bg-rose-500/12'
                  : isLatestChange
                    ? 'row-changed transition-colors'
                    : isEarlierChange
                      ? 'bg-amber-50/35 transition-colors hover:bg-amber-50/60 dark:bg-amber-500/6 dark:hover:bg-amber-500/10'
                      : 'transition-colors hover:bg-surface-subtle/60';

                return (
                  <tr key={entry.id} className={rowClass}>
                    {/* Time */}
                    <td className="whitespace-nowrap px-4 py-3.5 pl-5 font-mono text-xs font-semibold text-ink">
                      {timeChanged ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[11px] font-normal text-rose-600 line-through decoration-rose-400 dark:text-rose-400">
                            {entry.previous!.timeSlot}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-brand">
                            <ArrowRight className="h-3 w-3 shrink-0" />
                            {entry.timeSlot}
                          </span>
                        </div>
                      ) : (
                        <span>{entry.timeSlot}</span>
                      )}
                    </td>

                    {/* Class */}
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="inline-flex rounded-md border border-line bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                        {entry.className}
                      </span>
                    </td>

                    {/* Subject */}
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-ink">{entry.subject}</span>
                        {needsLab && (
                          <span
                            className="inline-flex items-center gap-0.5 rounded border border-cyan-300/70 bg-cyan-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-800 dark:border-cyan-500/30 dark:bg-cyan-500/12 dark:text-cyan-300"
                            title="Lab Rule: must only be assigned to a Lab room"
                          >
                            <FlaskConical className="h-2.5 w-2.5" />
                            Lab
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Faculty */}
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs sm:text-[13px]">
                      {facultyChanged ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[11px] text-rose-600 line-through decoration-rose-400 dark:text-rose-400">
                            {formatFaculty(entry.previous!.faculty)}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-brand">
                            <ArrowRight className="h-3 w-3 shrink-0" />
                            {formatFaculty(entry.faculty)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-ink-secondary">{formatFaculty(entry.faculty)}</span>
                      )}
                    </td>

                    {/* Room */}
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs sm:text-[13px]">
                      {roomChanged ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="font-mono text-[11px] text-rose-600 line-through decoration-rose-400 dark:text-rose-400">
                            {formatRoomLabel(entry.previous!.room)}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono font-semibold text-brand">
                            <ArrowRight className="h-3 w-3 shrink-0" />
                            {formatRoomLabel(entry.room)}
                          </span>
                          <span className="text-[10px] capitalize text-ink-muted">
                            {entry.roomType}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-medium text-ink">
                            {formatRoomLabel(entry.room)}
                          </span>
                          <span className="text-[10px] capitalize text-ink-muted">
                            {entry.roomType}
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="whitespace-nowrap px-4 py-3.5 pr-5">
                      {isUnfixable ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/20 dark:text-rose-300">
                          Needs Review
                        </span>
                      ) : isLatestChange && entry.wasAutoRepaired ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/20 dark:text-amber-300">
                          <RefreshCw className="h-2.5 w-2.5" />
                          Auto-Repaired
                        </span>
                      ) : isLatestChange && timeChanged ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300">
                          Rescheduled
                        </span>
                      ) : isLatestChange ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-brand-line bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                          Reassigned
                        </span>
                      ) : isEarlierChange ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary"
                          title={`Original: ${entry.original.timeSlot} · ${formatFaculty(entry.original.faculty)} · ${formatRoomLabel(entry.original.room)}`}
                        >
                          Preserved Fix
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-300">
                          On Schedule
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Visual Grid View */}
      {viewMode === 'grid' && (
        <div className="overflow-x-auto p-4 nice-scroll">
          <div
            className="grid min-w-[520px] gap-2.5"
            style={{ gridTemplateColumns: `92px repeat(${classColumns.length}, minmax(0, 1fr))` }}
          >
            {/* Header Row */}
            <div className="flex items-center justify-center rounded-xl border border-line bg-surface-subtle px-2 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Time
            </div>
            {classColumns.map((cls) => (
              <div
                key={cls}
                className="flex items-center justify-center rounded-xl border border-line bg-surface-subtle px-3 py-2 font-mono text-xs font-bold tracking-wide text-ink"
              >
                {cls}
              </div>
            ))}

            {/* Time Slot Rows */}
            {TIME_SLOTS.map((slot) => (
              <div key={slot} className="contents">
                <div className="flex items-center justify-center rounded-xl border border-line bg-surface-subtle/60 px-2 py-4 font-mono text-xs font-semibold text-ink">
                  {slot}
                </div>

                {classColumns.map((cls) => {
                  const entriesHere = schedule.filter(
                    (e) => e.timeSlot === slot && e.className === cls,
                  );
                  const movedAway = schedule.filter(
                    (e) =>
                      latestDisruptionId !== null &&
                      e.lastModifiedByDisruptionId === latestDisruptionId &&
                      e.previous !== null &&
                      e.previous.timeSlot === slot &&
                      e.timeSlot !== slot &&
                      e.className === cls,
                  );

                  return (
                    <div
                      key={`${slot}-${cls}`}
                      className="flex min-h-[108px] flex-col gap-2 rounded-xl border border-line bg-canvas/70 p-2.5"
                    >
                      {entriesHere.map((entry) => {
                        const isLatestChange =
                          latestDisruptionId !== null &&
                          entry.lastModifiedByDisruptionId === latestDisruptionId &&
                          entry.previous !== null;
                        const isEarlierChange = !isLatestChange && entry.changeHistory.length > 0;
                        const isUnfixable = highlightedUnfixableIds.has(entry.id);
                        const needsLab = isLabSubject(entry.subject);
                        const timeChanged =
                          isLatestChange && entry.previous!.timeSlot !== entry.timeSlot;
                        const facultyChanged =
                          isLatestChange && entry.previous!.faculty !== entry.faculty;
                        const roomChanged =
                          isLatestChange && entry.previous!.room !== entry.room;

                        const cardStyle = isUnfixable
                          ? 'border-rose-300 bg-rose-50/90 dark:border-rose-500/40 dark:bg-rose-500/15'
                          : isLatestChange && (timeChanged || entry.wasAutoRepaired)
                            ? 'border-amber-300 bg-amber-50/85 dark:border-amber-500/40 dark:bg-amber-500/12'
                            : isLatestChange
                              ? 'border-brand-line bg-brand-soft'
                              : isEarlierChange
                                ? 'border-line bg-surface'
                                : 'border-line bg-surface';

                        return (
                          <div
                            key={entry.id}
                            className={`flex flex-1 flex-col justify-between rounded-lg border p-2.5 transition-colors ${cardStyle}`}
                          >
                            <div>
                              <div className="mb-1.5 flex items-start justify-between gap-1.5">
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="text-xs font-bold text-ink">
                                    {entry.subject}
                                  </span>
                                  {needsLab && (
                                    <span className="inline-flex items-center gap-0.5 rounded border border-cyan-300/70 bg-cyan-50 px-1 py-0.5 text-[9px] font-semibold uppercase text-cyan-800 dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300">
                                      <FlaskConical className="h-2.5 w-2.5" />
                                      Lab
                                    </span>
                                  )}
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
                                    isUnfixable
                                      ? 'bg-rose-200 text-rose-900 dark:bg-rose-500/25 dark:text-rose-200'
                                      : isLatestChange && (entry.wasAutoRepaired || timeChanged)
                                        ? 'bg-amber-200/80 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200'
                                        : isLatestChange
                                          ? 'bg-brand text-white dark:text-slate-950'
                                          : isEarlierChange
                                            ? 'bg-surface-subtle text-ink-secondary'
                                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  }`}
                                >
                                  {getEntryStatusLabel(
                                    entry,
                                    isLatestChange,
                                    isEarlierChange,
                                    isUnfixable,
                                    timeChanged,
                                  )}
                                </span>
                              </div>

                              <div className="space-y-1 text-[11px] text-ink-secondary">
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="text-ink-muted">Faculty:</span>
                                  {facultyChanged ? (
                                    <>
                                      <span className="text-rose-600 line-through dark:text-rose-400">
                                        {formatFaculty(entry.previous!.faculty)}
                                      </span>
                                      <ArrowRight className="h-2.5 w-2.5 text-ink-muted" />
                                      <span className="font-semibold text-brand">
                                        {formatFaculty(entry.faculty)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-medium text-ink">
                                      {formatFaculty(entry.faculty)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="text-ink-muted">Room:</span>
                                  {roomChanged ? (
                                    <>
                                      <span className="font-mono text-rose-600 line-through dark:text-rose-400">
                                        {formatRoomLabel(entry.previous!.room)}
                                      </span>
                                      <ArrowRight className="h-2.5 w-2.5 text-ink-muted" />
                                      <span className="font-mono font-semibold text-brand">
                                        {formatRoomLabel(entry.room)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono font-medium text-ink">
                                      {formatRoomLabel(entry.room)}{' '}
                                      <span className="font-sans text-[10px] font-normal capitalize text-ink-muted">
                                        ({entry.roomType})
                                      </span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {timeChanged && (
                              <div className="mt-2 inline-flex items-center gap-1 rounded border border-amber-300/70 bg-amber-100/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/20 dark:text-amber-200">
                                Moved {entry.previous!.timeSlot} → {entry.timeSlot}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {movedAway.map((ghost) => (
                        <div
                          key={`ghost-${ghost.id}`}
                          className="rounded-lg border border-dashed border-amber-400/70 bg-amber-50/50 px-2.5 py-2 text-[11px] text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
                        >
                          <div className="font-medium line-through decoration-rose-400">
                            {ghost.subject}
                          </div>
                          <div className="font-mono text-[10px] text-amber-800 dark:text-amber-300">
                            Moved → {ghost.timeSlot} ({formatRoomLabel(ghost.room)})
                          </div>
                        </div>
                      ))}

                      {entriesHere.length === 0 && movedAway.length === 0 && (
                        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line py-4 text-[11px] text-ink-muted">
                          Free period
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subtle legend footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-subtle/50 px-5 py-2.5 text-[11px] text-ink-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            On Schedule
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-brand" />
            Updated (Before → After)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Rescheduled / Auto-Repaired
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            Blocked / Unresolved
          </span>
        </div>
        <span className="font-mono text-[10px] text-ink-muted">Slots: 10–11 · 11–12 · 12–1</span>
      </div>
    </section>
  );
}
