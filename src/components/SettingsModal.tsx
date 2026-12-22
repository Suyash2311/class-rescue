import { useEffect, useRef, useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, Shield, Trash2, X } from 'lucide-react';
import { hasEnvApiKey } from '../services/geminiService.ts';

interface SettingsModalProps {
  open: boolean;
  currentKey: string;
  onSaveKey: (key: string) => void;
  onClose: () => void;
}

export function SettingsModal({ open, currentKey, onSaveKey, onClose }: SettingsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(currentKey);
  const [showKey, setShowKey] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const envKeyPresent = hasEnvApiKey();

  useEffect(() => {
    setDraft(currentKey);
    setSavedFeedback(false);
  }, [currentKey, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKey(draft.trim());
    setSavedFeedback(true);
    setTimeout(() => {
      onClose();
    }, 350);
  };

  const handleClear = () => {
    setDraft('');
    onSaveKey('');
  };

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
      aria-labelledby="settings-modal-title"
    >
      <div className="rounded-2xl border border-line bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-line bg-brand-soft text-brand">
              <KeyRound className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 id="settings-modal-title" className="text-sm font-semibold text-ink">
                Gemini AI &amp; Parser Settings
              </h2>
              <p className="text-xs text-ink-muted">
                Configure optional Gemini 3.5 Flash-Lite NLP parsing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-ink-muted transition hover:bg-surface-subtle hover:text-ink"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 px-5 py-4">
          <div className="rounded-xl border border-brand-line bg-brand-soft p-3 text-xs leading-relaxed text-ink">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-brand">
              <Shield className="h-3.5 w-3.5" />
              Deterministic Safety Guarantee
            </div>
            Gemini only helps with natural-language parsing. Every timetable change, Lab Rule check,
            student notice, and zero-clash guarantee is enforced strictly by the local TypeScript
            engine.
          </div>

          <div className="space-y-1.5">
            <label htmlFor="gemini-api-key" className="block text-xs font-medium text-ink">
              Google Gemini API Key
            </label>
            <div className="relative">
              <input
                id="gemini-api-key"
                type={showKey ? 'text' : 'password'}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="AIzaSy..."
                autoComplete="off"
                className="w-full rounded-xl border border-line bg-canvas/70 py-2.5 pl-3 pr-10 font-mono text-xs text-ink outline-none transition placeholder:text-ink-muted focus:border-brand focus:bg-surface focus:ring-3 focus:ring-brand/15"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink"
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-ink-muted">
              Stored only in your browser&apos;s{' '}
              <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[10px] text-ink">
                localStorage
              </code>
              . You can also set{' '}
              <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[10px] text-ink">
                VITE_GEMINI_API_KEY
              </code>{' '}
              in{' '}
              <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[10px] text-ink">
                .env
              </code>
              .
              {envKeyPresent && (
                <span className="ml-1 font-medium text-emerald-700 dark:text-emerald-400">
                  (Env key detected)
                </span>
              )}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface-subtle px-3 py-2.5 text-[11px] text-ink-secondary">
            <span className="font-semibold text-ink">Fallback mode:</span> If no key is set,
            rate-limited, or exceeds 3.5s, ClassRescue silently switches to its built-in smart
            local NLP parser.
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {currentKey ? (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear key
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink-secondary transition hover:bg-surface-subtle hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-hover dark:text-slate-950"
              >
                {savedFeedback ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Saved
                  </>
                ) : (
                  'Save Settings'
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </dialog>
  );
}
