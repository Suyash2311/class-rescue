import { AlertOctagon, ShieldCheck } from 'lucide-react';
import type { ValidationResult } from '../types/timetable.ts';

interface ClashStatusBadgeProps {
  validation: ValidationResult;
}

export function ClashStatusBadge({ validation }: ClashStatusBadgeProps) {
  if (validation.valid) {
    return (
      <div
        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-300"
        title={`Checked ${validation.checkedEntries} classes: no teacher, class, or room clashes; Lab Rule and availability verified.`}
      >
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
        <span className="font-mono text-[11px]">0 Clashes Verified</span>
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
      title={validation.clashes.map((c) => c.message).join('\n')}
    >
      <AlertOctagon className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
      <span className="font-mono text-[11px]">
        {validation.clashes.length} {validation.clashes.length === 1 ? 'Clash' : 'Clashes'} Detected
      </span>
    </div>
  );
}
