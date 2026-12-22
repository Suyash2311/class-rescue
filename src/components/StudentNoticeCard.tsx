import { useState } from 'react';
import { Check, Copy, ExternalLink, MessageSquareText } from 'lucide-react';

interface StudentNoticeCardProps {
  notice: string;
  source?: 'gemini' | 'local';
}

export function StudentNoticeCard({ notice, source }: StudentNoticeCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(notice);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = notice;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-400">
            <MessageSquareText className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-ink">
              WhatsApp Student Notice
            </h3>
            <p className="text-[11px] text-ink-muted">
              {source === 'gemini'
                ? 'Drafted by Gemini 3.5 Flash-Lite'
                : 'Generated deterministically (instant)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${copied
                ? 'bg-emerald-600 text-white'
                : 'border border-line bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
              }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Notice
              </>
            )}
          </button>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(notice)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            title="Open WhatsApp with this notice pre-filled"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Share on WhatsApp
          </a>
        </div>
      </div>

      <div className="bg-emerald-50/40 p-4 dark:bg-emerald-500/6">
        <div className="rounded-xl rounded-tl-sm border border-emerald-200/80 bg-surface px-4 py-3 text-xs leading-relaxed text-ink whitespace-pre-wrap dark:border-emerald-500/25">
          {notice}
        </div>
      </div>
    </section>
  );
}
