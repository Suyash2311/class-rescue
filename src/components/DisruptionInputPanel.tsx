import { Loader2, Send, Sparkles, Zap } from 'lucide-react';
import { QUICK_DEMO_PROMPTS, type QuickDemoPrompt } from '../data/initialData.ts';

interface DisruptionInputPanelProps {
  value: string;
  onChange: (val: string) => void;
  onSubmit: (overrideText?: string) => void;
  isProcessing: boolean;
  hasApiKey: boolean;
}

const TONE_STYLES: Record<QuickDemoPrompt['tone'], string> = {
  indigo:
    'border-brand-line bg-brand-soft text-ink hover:opacity-90',
  amber:
    'border-amber-200 bg-amber-50/75 text-amber-950 hover:bg-amber-100/75 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200 dark:hover:bg-amber-500/20',
  slate:
    'border-line bg-surface-subtle text-ink hover:opacity-90',
  rose:
    'border-rose-200 bg-rose-50/75 text-rose-950 hover:bg-rose-100/75 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-200 dark:hover:bg-rose-500/20',
};

export function DisruptionInputPanel({
  value,
  onChange,
  onSubmit,
  isProcessing,
  hasApiKey,
}: DisruptionInputPanelProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey || !e.shiftKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!isProcessing && value.trim()) {
        onSubmit();
      }
    }
  };

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 transition-colors">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white dark:text-slate-950">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-ink">Report Disruption</h2>
            <p className="text-xs text-ink-muted">
              Type in everyday language — press Enter to resolve
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-subtle px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
          <Sparkles className="h-2.5 w-2.5 text-brand" />
          {hasApiKey ? 'Gemini + Fallback' : 'Local NLP'}
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!isProcessing && value.trim()) onSubmit();
        }}
        className="space-y-3"
      >
        <div className="relative">
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            disabled={isProcessing}
            placeholder='e.g. "Patil sir won&#39;t be there post 11" or "Lab 2 PCs are down today"'
            className="w-full resize-none rounded-xl border border-line bg-canvas/80 px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:bg-surface focus:ring-3 focus:ring-brand/15 disabled:opacity-60"
          />
        </div>

        <button
          type="submit"
          disabled={isProcessing || !value.trim()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-45 dark:text-slate-950"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing &amp; verifying clashes…
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Resolve Disruption
            </>
          )}
        </button>
      </form>

      {/* 4 Quick-Test Demo Buttons */}
      <div className="mt-4 border-t border-line pt-3.5">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          Quick-test scenarios
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {QUICK_DEMO_PROMPTS.map((demo) => (
            <button
              key={demo.id}
              type="button"
              disabled={isProcessing}
              onClick={() => {
                onChange(demo.text);
                onSubmit(demo.text);
              }}
              className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${TONE_STYLES[demo.tone]}`}
            >
              <span className="text-xs font-semibold">{demo.label}</span>
              <span className="text-[11px] opacity-75">{demo.subtitle}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
