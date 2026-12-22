import { AlertTriangle, CalendarCheck2, Layers, ShieldCheck } from 'lucide-react';
import { TIME_SLOTS } from '../data/initialData.ts';
import { isLabSubject } from '../engine/timeUtils.ts';
import { computeFreeResourcesView } from '../engine/validator.ts';
import type { TimetableEntry, Unavailability, ValidationResult } from '../types/timetable.ts';

interface StatsStripProps {
  schedule: TimetableEntry[];
  unavailabilities: Unavailability[];
  historyCount: number;
  validation: ValidationResult;
}

export function StatsStrip({
  schedule,
  unavailabilities,
  historyCount,
  validation,
}: StatsStripProps) {
  const labCount = schedule.filter((e) => isLabSubject(e.subject)).length;
  const lectureCount = schedule.length - labCount;
  const { faculty, rooms } = computeFreeResourcesView(schedule, unavailabilities, TIME_SLOTS);
  const freeResourceSlots =
    faculty.reduce((acc, f) => acc + f.freeCount, 0) +
    rooms.reduce((acc, r) => acc + r.freeCount, 0);

  return (
    <section
      aria-label="Key timetable metrics"
      className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
    >
      {/* Total Sessions */}
      <div className="rounded-xl border border-line bg-surface px-4 py-3.5 transition-colors">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Total Sessions
          </span>
          <CalendarCheck2 className="h-4 w-4 text-brand" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold tracking-tight text-ink">
            {schedule.length}
          </span>
          <span className="text-xs text-ink-muted">
            {lectureCount} lec · {labCount} lab
          </span>
        </div>
      </div>

      {/* Active Disruptions */}
      <div className="rounded-xl border border-line bg-surface px-4 py-3.5 transition-colors">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Active Disruptions
          </span>
          <AlertTriangle
            className={`h-4 w-4 ${
              unavailabilities.length > 0 ? 'text-amber-500 dark:text-amber-400' : 'text-ink-muted'
            }`}
          />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold tracking-tight text-ink">
            {unavailabilities.length}
          </span>
          <span className="text-xs text-ink-muted">
            {historyCount} {historyCount === 1 ? 'event' : 'events'} logged
          </span>
        </div>
      </div>

      {/* Free Resource Slots */}
      <div className="rounded-xl border border-line bg-surface px-4 py-3.5 transition-colors">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Free Resource Slots
          </span>
          <Layers className="h-4 w-4 text-brand" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold tracking-tight text-ink">
            {freeResourceSlots}
          </span>
          <span className="text-xs text-ink-muted">faculty &amp; rooms</span>
        </div>
      </div>

      {/* Clash Guard */}
      <div
        className={`rounded-xl border px-4 py-3.5 transition-colors ${
          validation.valid
            ? 'border-emerald-200/90 bg-emerald-50/50 dark:border-emerald-500/25 dark:bg-emerald-500/10'
            : 'border-rose-200 bg-rose-50/70 dark:border-rose-500/30 dark:bg-rose-500/10'
        }`}
      >
        <div className="mb-2 flex items-center justify-between">
          <span
            className={`text-[11px] font-semibold uppercase tracking-wider ${
              validation.valid
                ? 'text-emerald-800/80 dark:text-emerald-300/90'
                : 'text-rose-800 dark:text-rose-300'
            }`}
          >
            Clash Guard
          </span>
          <ShieldCheck
            className={`h-4 w-4 ${
              validation.valid
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          />
        </div>
        <div className="flex items-baseline gap-2">
          <span
            className={`font-mono text-2xl font-bold tracking-tight ${
              validation.valid
                ? 'text-emerald-800 dark:text-emerald-300'
                : 'text-rose-800 dark:text-rose-300'
            }`}
          >
            {validation.clashes.length}
          </span>
          <span
            className={`text-xs font-semibold ${
              validation.valid
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {validation.valid ? '0 Clashes Verified' : 'Clashes Detected'}
          </span>
        </div>
      </div>
    </section>
  );
}
