import { AlertCircle, Building2, FlaskConical, Users } from 'lucide-react';
import { TIME_SLOTS } from '../data/initialData.ts';
import type { TimetableEntry, Unavailability } from '../types/timetable.ts';
import { computeFreeResourcesView, type ResourceAvailabilityRow } from '../engine/validator.ts';
import { formatFaculty, formatRoomLabel, formatSlotList } from '../engine/timeUtils.ts';

interface FreeResourcesPanelProps {
  schedule: TimetableEntry[];
  unavailabilities: Unavailability[];
}

function ResourceTable({
  title,
  icon,
  rows,
  isRoom,
}: {
  title: string;
  icon: React.ReactNode;
  rows: ResourceAvailabilityRow[];
  isRoom?: boolean;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
        {icon}
        <span>{title}</span>
      </div>
      <div className="overflow-hidden rounded-xl border border-line">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-line bg-surface-subtle text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              <th className="py-2 pl-3 pr-2">Resource</th>
              {TIME_SLOTS.map((slot) => (
                <th key={slot} className="px-2 py-2 text-center font-mono">
                  {slot}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-surface">
            {rows.map((row) => (
              <tr key={row.name} className="transition-colors hover:bg-surface-subtle/50">
                <td className="py-2 pl-3 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-medium text-ink ${isRoom ? 'font-mono text-[11px]' : ''}`}
                    >
                      {isRoom ? formatRoomLabel(row.name) : formatFaculty(row.name)}
                    </span>
                    {row.roomType === 'lab' && (
                      <span className="inline-flex items-center gap-0.5 rounded border border-cyan-300/70 bg-cyan-50 px-1 py-0.5 text-[9px] font-semibold uppercase text-cyan-800 dark:border-cyan-500/30 dark:bg-cyan-500/12 dark:text-cyan-300">
                        <FlaskConical className="h-2.5 w-2.5" />
                        Lab
                      </span>
                    )}
                  </div>
                </td>
                {row.slots.map((s) => (
                  <td key={s.slot} className="px-1.5 py-1.5 text-center">
                    {s.status === 'free' && (
                      <span
                        title={s.detail}
                        className="inline-flex w-full items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-[10px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-300"
                      >
                        Free
                      </span>
                    )}
                    {s.status === 'assigned' && (
                      <span
                        title={s.detail}
                        className="inline-flex w-full items-center justify-center rounded-md border border-brand-line bg-brand-soft px-1.5 py-1 text-[10px] font-semibold text-brand"
                      >
                        In Use
                      </span>
                    )}
                    {s.status === 'unavailable' && (
                      <span
                        title={s.detail}
                        className="inline-flex w-full items-center justify-center rounded-md border border-rose-200 bg-rose-50 px-1.5 py-1 text-[10px] font-semibold text-rose-700 line-through dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                      >
                        Out
                      </span>
                    )}
                    {s.status === 'not_free' && (
                      <span
                        title={s.detail}
                        className="inline-flex w-full items-center justify-center rounded-md px-1.5 py-1 font-mono text-[10px] text-ink-muted/50"
                      >
                        —
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FreeResourcesPanel({ schedule, unavailabilities }: FreeResourcesPanelProps) {
  const { faculty, rooms } = computeFreeResourcesView(schedule, unavailabilities, TIME_SLOTS);
  const totalFreeSlots =
    faculty.reduce((acc, f) => acc + f.freeCount, 0) +
    rooms.reduce((acc, r) => acc + r.freeCount, 0);

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 transition-colors">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-ink">Free Resources Pool</h2>
          <p className="text-xs text-ink-muted">
            Dynamically updates after every fix or disruption
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-300">
          <span className="font-mono">{totalFreeSlots}</span> free resource-slots
        </span>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ResourceTable
          title="Faculty Availability"
          icon={<Users className="h-3.5 w-3.5 text-brand" />}
          rows={faculty}
        />
        <ResourceTable
          title="Rooms & Labs Availability"
          icon={<Building2 className="h-3.5 w-3.5 text-brand" />}
          rows={rooms}
          isRoom
        />
      </div>

      {unavailabilities.length > 0 && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-500/30 dark:bg-rose-500/10">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-300">
            <AlertCircle className="h-3.5 w-3.5" />
            Active Unavailabilities (<span className="font-mono">{unavailabilities.length}</span>)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unavailabilities.map((u) => (
              <span
                key={u.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-surface px-2.5 py-0.5 text-[11px] font-medium text-rose-800 dark:border-rose-500/35 dark:text-rose-200"
              >
                <span className="font-semibold">
                  {u.resourceKind === 'room'
                    ? formatRoomLabel(u.resourceName)
                    : formatFaculty(u.resourceName)}
                </span>
                <span className="text-rose-400">·</span>
                <span className="font-mono text-[10px]">{formatSlotList(u.slots)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-emerald-500" /> Free &amp; eligible
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-brand" /> Currently assigned
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-rose-500" /> Marked unavailable
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="font-mono">—</span> Outside listed free periods
        </span>
      </div>
    </section>
  );
}
