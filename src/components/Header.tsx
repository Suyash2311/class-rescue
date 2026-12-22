import { Cpu, Moon, RotateCcw, Settings2, Sparkles, Sun, Undo2 } from 'lucide-react';
import type { ValidationResult } from '../types/timetable.ts';
import { ClashStatusBadge } from './ClashStatusBadge.tsx';

interface HeaderProps {
  validation: ValidationResult;
  hasApiKey: boolean;
  canUndo: boolean;
  historyCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onUndo: () => void;
  onReset: () => void;
  onOpenSettings: () => void;
}

export function Header({
  validation,
  hasApiKey,
  canUndo,
  historyCount,
  theme,
  onToggleTheme,
  onUndo,
  onReset,
  onOpenSettings,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/92 backdrop-blur-md transition-colors">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white shadow-sm dark:text-slate-950">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2.5" />
              <path d="M3 10h18" />
              <path d="m9 15 2 2 4-4" />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-bold tracking-tight text-ink">ClassRescue</h1>
              <span className="hidden rounded-md border border-brand-line bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand sm:inline-block">
                Coordinator Desk
              </span>
            </div>
            <p className="text-xs text-ink-muted">
              Deterministic timetable disruption resolver
            </p>
          </div>
        </div>

        {/* Status & Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <ClashStatusBadge validation={validation} />

          <button
            type="button"
            onClick={onOpenSettings}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
              hasApiKey
                ? 'border-brand-line bg-brand-soft text-brand hover:opacity-90'
                : 'border-line bg-surface-subtle text-ink-secondary hover:text-ink'
            }`}
            title="Configure Gemini API key or inspect parser mode"
          >
            {hasApiKey ? (
              <>
                <Sparkles className="h-3 w-3" />
                <span>Gemini 3.5 Flash-Lite</span>
              </>
            ) : (
              <>
                <Cpu className="h-3 w-3" />
                <span>Local NLP Mode</span>
              </>
            )}
          </button>

          <div className="mx-0.5 hidden h-5 w-px bg-line sm:block" />

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-surface-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            title={canUndo ? 'Undo last action' : 'Nothing to undo'}
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo Last</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={historyCount === 0 && !canUndo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            title="Reset timetable to preloaded schedule"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center justify-center rounded-lg border border-line bg-surface p-1.5 text-ink-secondary transition hover:bg-surface-subtle hover:text-ink"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-ink-secondary" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center justify-center rounded-lg border border-line bg-surface p-1.5 text-ink-secondary transition hover:bg-surface-subtle hover:text-ink"
            aria-label="Settings and Gemini API Key"
            title="API Key & Settings"
          >
            <Settings2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
