import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Info,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { ResolutionOutcome } from '../types/timetable.ts';
import {
  formatFaculty,
  formatFacultyMentions,
  formatRoomLabel,
} from '../engine/timeUtils.ts';

interface ResolutionPanelProps {
  outcome: ResolutionOutcome | null;
  fallbackNotice?: string;
  onApplySuggestion: (text: string) => void;
}

export function ResolutionPanel({
  outcome,
  fallbackNotice,
  onApplySuggestion,
}: ResolutionPanelProps) {
  if (!outcome) {
    return (
      <section className="rounded-2xl border border-dashed border-line bg-surface/65 p-5 transition-colors">
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-subtle text-brand">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-ink">Ready for disruption triage</h3>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Try clicking <span className="font-semibold text-ink">Patil leave after 11</span>{' '}
              followed by <span className="font-semibold text-ink">Lab 2 down today</span> to see
              multi-disruption chaining, Lab Rule enforcement, and automatic clash checking in
              action.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1 font-mono text-[10px] font-medium text-ink-muted">
              <span className="rounded-md border border-line bg-surface-subtle px-2 py-0.5">
                01 Parse NL
              </span>
              <span className="rounded-md border border-line bg-surface-subtle px-2 py-0.5">
                02 CSP Solve
              </span>
              <span className="rounded-md border border-line bg-surface-subtle px-2 py-0.5">
                03 Verify 0 Clashes
              </span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface transition-colors">
      {/* Info notice if duplicate skipped */}
      {fallbackNotice && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200">
          <Info className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{fallbackNotice}</span>
        </div>
      )}

      {/* Status Banner */}
      {outcome.status === 'resolved' && (
        <div className="flex items-start justify-between gap-2 border-b border-emerald-200/80 bg-emerald-50/75 px-5 py-3.5 dark:border-emerald-500/25 dark:bg-emerald-500/10">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="text-sm font-semibold text-emerald-950 dark:text-emerald-200">
                Disruption Resolved &amp; Verified
              </h3>
              <p className="text-xs text-emerald-800 dark:text-emerald-300/90">
                {formatFacultyMentions(outcome.summary)}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-emerald-200 bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800 dark:border-emerald-500/30 dark:text-emerald-300">
            {outcome.source === 'gemini' ? 'Gemini + Engine' : 'Local Engine'}
          </span>
        </div>
      )}

      {outcome.status === 'clarify' && (
        <div className="flex items-start justify-between gap-2 border-b border-amber-200/80 bg-amber-50/80 px-5 py-3.5 dark:border-amber-500/25 dark:bg-amber-500/10">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                Clarification Needed
              </h3>
              <p className="text-xs text-amber-800 dark:text-amber-300/90">
                No timetable changes were made.
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-amber-200 bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:border-amber-500/30 dark:text-amber-300">
            No Guessing
          </span>
        </div>
      )}

      {outcome.status === 'no_solution' && (
        <div className="flex items-start justify-between gap-2 border-b border-rose-200/80 bg-rose-50/80 px-5 py-3.5 dark:border-rose-500/25 dark:bg-rose-500/10">
          <div className="flex items-start gap-2.5">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <h3 className="text-sm font-semibold text-rose-950 dark:text-rose-200">
                No Valid Solution Possible
              </h3>
              <p className="text-xs text-rose-800 dark:text-rose-300/90">
                {formatFacultyMentions(outcome.summary)}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-rose-200 bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-800 dark:border-rose-500/30 dark:text-rose-300">
            Unchanged
          </span>
        </div>
      )}

      {outcome.status === 'no_impact' && (
        <div className="flex items-start justify-between gap-2 border-b border-line bg-surface-subtle px-5 py-3.5">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-ink-secondary" />
            <div>
              <h3 className="text-sm font-semibold text-ink">No Scheduled Classes Affected</h3>
              <p className="text-xs text-ink-secondary">
                {formatFacultyMentions(outcome.summary)}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-secondary">
            Logged
          </span>
        </div>
      )}

      {/* Body Content */}
      <div className="space-y-4 px-5 py-4">
        {outcome.status === 'clarify' && (
          <div className="space-y-3">
            <p className="text-sm font-medium leading-relaxed text-ink">
              {formatFacultyMentions(outcome.clarifyingQuestion ?? '')}
            </p>
            {outcome.clarifyingSuggestions && outcome.clarifyingSuggestions.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Quick replies
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {outcome.clarifyingSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onApplySuggestion(s)}
                      className="rounded-lg border border-amber-200 bg-amber-50/75 px-2.5 py-1.5 text-xs font-medium text-amber-950 transition hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200 dark:hover:bg-amber-500/20"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {outcome.invalidatedFixes.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-950 dark:text-amber-200">
              <RefreshCw className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              Earlier Fix Invalidated —{' '}
              {outcome.status === 'resolved' ? 'Auto-Repaired' : 'Cannot Auto-Repair'}
            </div>
            <ul className="space-y-1 text-xs text-amber-900 dark:text-amber-200/90">
              {outcome.invalidatedFixes.map((inv) => (
                <li key={inv.entryId}>
                  <span className="font-semibold">
                    {inv.className} {inv.subject}
                  </span>{' '}
                  (prior fix: {formatFacultyMentions(inv.previousFixDescription)}) —{' '}
                  {formatFacultyMentions(inv.reason)}.
                </li>
              ))}
            </ul>
          </div>
        )}

        {outcome.status === 'resolved' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <span>
                Affected Classes &amp; Reasoning (
                <span className="font-mono">{outcome.changes.length}</span>)
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] normal-case text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="h-3 w-3" />
                {outcome.validation.valid ? '0 clashes verified' : 'Check clashes'}
              </span>
            </div>

            {outcome.changes.map((c) => {
              const timeChanged = c.before.timeSlot !== c.after.timeSlot;
              const facultyChanged = c.before.faculty !== c.after.faculty;
              const roomChanged = c.before.room !== c.after.room;

              return (
                <div
                  key={c.entryId}
                  className="rounded-xl border border-line bg-surface-subtle/60 p-3.5"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-ink px-2 py-0.5 font-mono text-[11px] font-semibold text-surface">
                        {c.className}
                      </span>
                      <span className="text-sm font-semibold text-ink">{c.subject}</span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        c.repairedInvalidatedFix
                          ? 'border border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/20 dark:text-amber-300'
                          : c.strategy === 'rescheduled'
                            ? 'border border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300'
                            : 'border border-brand-line bg-brand-soft text-brand'
                      }`}
                    >
                      {c.repairedInvalidatedFix
                        ? 'Auto-Repaired'
                        : c.strategy === 'rescheduled'
                          ? 'Time Slot Moved'
                          : 'Same-Slot Swap'}
                    </span>
                  </div>

                  <div className="mb-2 flex flex-wrap gap-1.5 text-xs">
                    {timeChanged && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 font-mono">
                        <span className="text-rose-600 line-through dark:text-rose-400">
                          {c.before.timeSlot}
                        </span>
                        <ArrowRight className="h-3 w-3 text-ink-muted" />
                        <span className="font-semibold text-brand">{c.after.timeSlot}</span>
                      </span>
                    )}
                    {facultyChanged && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5">
                        <span className="text-rose-600 line-through dark:text-rose-400">
                          {formatFaculty(c.before.faculty)}
                        </span>
                        <ArrowRight className="h-3 w-3 text-ink-muted" />
                        <span className="font-semibold text-brand">
                          {formatFaculty(c.after.faculty)}
                        </span>
                      </span>
                    )}
                    {roomChanged && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 font-mono">
                        <span className="text-rose-600 line-through dark:text-rose-400">
                          {formatRoomLabel(c.before.room)}
                        </span>
                        <ArrowRight className="h-3 w-3 text-ink-muted" />
                        <span className="font-semibold text-brand">
                          {formatRoomLabel(c.after.room)}
                        </span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-ink-secondary">
                    <span className="font-semibold text-ink">Why:</span>{' '}
                    {formatFacultyMentions(c.reason)}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {outcome.status === 'no_solution' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-rose-200 bg-rose-50/75 p-3 text-xs leading-relaxed text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-200">
              <div className="mb-1 flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                Honest Constraint Report
              </div>
              {outcome.noSolutionReason
                ? formatFacultyMentions(outcome.noSolutionReason)
                : ''}{' '}
              No teacher, room, or slot was invented, and the live timetable remains unchanged.
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Unfixable Classes (
                <span className="font-mono">{outcome.unfixableClasses.length}</span>)
              </p>
              {outcome.unfixableClasses.map((u) => (
                <div
                  key={u.entryId}
                  className="rounded-xl border border-rose-200 bg-surface p-3 text-xs dark:border-rose-500/30"
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">
                      {u.className} — {u.subject}
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {u.timeSlot} · {formatFaculty(u.faculty)} · {formatRoomLabel(u.room)}
                    </span>
                  </div>
                  <p className="text-rose-700 dark:text-rose-300">
                    {formatFacultyMentions(u.reason)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {outcome.status === 'no_impact' && (
          <p className="text-xs leading-relaxed text-ink-secondary">
            The resource has been added to{' '}
            <span className="font-semibold text-ink">Active Unavailabilities</span> and removed from
            the Free Resources pool so future disruption fixes will never assign it during that
            window.
          </p>
        )}
      </div>
    </section>
  );
}
