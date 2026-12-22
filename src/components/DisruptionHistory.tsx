import { CheckCircle2, History, Info, RefreshCw, XCircle } from 'lucide-react';
import { formatFacultyMentions } from '../engine/timeUtils.ts';
import type { DisruptionHistoryItem } from '../types/timetable.ts';

interface DisruptionHistoryProps {
  history: DisruptionHistoryItem[];
}

export function DisruptionHistory({ history }: DisruptionHistoryProps) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 transition-colors">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-ink-muted" />
          <h3 className="text-sm font-semibold tracking-tight text-ink">Disruption History</h3>
        </div>
        <span className="rounded-full border border-line bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary">
          {history.length}
        </span>
      </div>

      {history.length === 0 ? (
        <p className="py-2 text-xs text-ink-muted">
          No disruptions logged yet. State persists across multiple disruptions so earlier fixes are
          preserved or auto-repaired.
        </p>
      ) : (
        <ol className="relative space-y-3 border-l border-line pl-4">
          {[...history].reverse().map((item) => (
            <li key={item.id} className="relative">
              <span
                className={`absolute -left-[21px] top-1.5 flex h-2.5 w-2.5 rounded-full ring-4 ring-surface ${
                  item.status === 'resolved'
                    ? 'bg-emerald-500'
                    : item.status === 'no_solution'
                      ? 'bg-rose-500'
                      : 'bg-ink-muted'
                }`}
              />
              <div className="rounded-xl border border-line bg-surface-subtle/60 px-3.5 py-2.5">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] font-semibold text-ink-muted">
                      #{item.index}
                    </span>
                    {item.status === 'resolved' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-300">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Resolved
                      </span>
                    )}
                    {item.status === 'no_solution' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                        <XCircle className="h-2.5 w-2.5" />
                        No Solution
                      </span>
                    )}
                    {item.status === 'no_impact' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
                        <Info className="h-2.5 w-2.5" />
                        No Impact
                      </span>
                    )}
                    {item.status === 'resolved' && item.invalidatedFixes.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/20 dark:text-amber-300">
                        <RefreshCw className="h-2.5 w-2.5" />
                        Auto-repaired
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] text-ink-muted">{item.timestamp}</span>
                </div>

                <p className="text-xs font-medium text-ink">&ldquo;{item.rawInput}&rdquo;</p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  {formatFacultyMentions(item.summary)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
