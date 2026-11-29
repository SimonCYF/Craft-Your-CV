import { Check, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Translate } from '@/i18n';
import { aiAvailable } from '@/review/ai';
import type { Suggestion } from '@/review/types';
import { Spinner } from './shared';

function Marked({ s }: { s: Suggestion }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  s.marks.forEach((m, i) => {
    if (m.start > at) parts.push(s.original.slice(at, m.start));
    parts.push(
      <mark
        key={i}
        title={m.label}
        className="rounded-sm bg-accent px-0.5 underline decoration-wavy decoration-on-accent/60 underline-offset-4"
      >
        {s.original.slice(m.start, m.end)}
      </mark>,
    );
    at = m.end;
  });
  parts.push(s.original.slice(at));
  return <>{parts}</>;
}

export function FixTab({
  t,
  items,
  drafts,
  onDraft,
  aiText,
  aiBusy,
  aiFailed,
  onAi,
  onApply,
  onReject,
}: {
  t: Translate;
  items: Suggestion[];
  drafts: Record<string, string>;
  onDraft: (id: string, v: string) => void;
  aiText: Record<string, string>;
  aiBusy: boolean;
  aiFailed: boolean;
  onAi: (list: Suggestion[]) => void;
  onApply: (from: string, to: string) => void;
  onReject: (id: string) => void;
}) {
  if (!items.length) {
    return (
      <div className="rounded-sm border-2 border-dashed border-ink bg-paper p-8">
        <h2 className="text-2xl font-bold tracking-tight">{t('No weak lines found')}</h2>
        <p className="mt-2 max-w-[58ch] text-muted">
          {t(
            'Every bullet is specific, varied and measurable, or you have already worked through them. Check the other tabs for the rest.',
          )}
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-4" aria-busy={aiBusy}>
      <div className="rounded-sm border-2 border-ink bg-paper p-5">
        <h2 className="text-2xl font-bold tracking-tight">
          {t('{n} lines to improve', { n: items.length })}
        </h2>
        <p className="mt-1 text-muted">
          {t(
            'Weak wording is highlighted in your own text. Each line has an improved version beside it: apply it, edit it first, or reject it. Responsibilities become achievements.',
          )}
        </p>
        {aiAvailable ? (
          <div className="mt-3">
            <Button
              variant="primary"
              size="sm"
              disabled={aiBusy}
              onClick={() => onAi(items.slice(0, 12))}
            >
              {aiBusy ? <Spinner /> : <Sparkles />}
              {aiBusy ? t('Thinking…') : t('Improve the top 12 with AI')}
            </Button>
            {aiBusy && (
              <p role="status" className="mt-2 text-sm font-semibold">
                {t('The AI is rewriting your lines. This can take a few seconds.')}
              </p>
            )}
            {aiFailed && !aiBusy && (
              <p role="alert" className="mt-2 text-sm font-semibold">
                {t('The AI did not answer, so these are the built-in suggestions.')}
              </p>
            )}
            <p className="mt-2 text-sm text-muted">
              {t(
                'Uses AI (Claude Haiku). Only the lines you improve are sent, with their job title, and nothing is stored. Everything else stays in your browser.',
              )}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">
            {t(
              'These rewrites are built in your browser from rules. Words in [brackets] are facts only you know: fill them in.',
            )}
          </p>
        )}
      </div>
      {items.map((s) => {
        const proposed = drafts[s.id] ?? aiText[s.id] ?? s.rewrite;
        const open = /\[[^\]]*\]/.test(proposed);
        const same = proposed.trim() === s.original.trim() || !proposed.trim();
        return (
          <article key={s.id} className="rounded-sm border-2 border-ink bg-paper p-5">
            <ul className="flex flex-wrap gap-1.5">
              {s.issues.map((i) => (
                <li
                  key={i}
                  className="rounded-sm border border-ink bg-tint px-2 text-xs font-bold uppercase"
                >
                  {t(i)}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-sm text-muted">{s.where}</p>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-muted">
                  {t('Original')}
                </p>
                <p className="mt-1 rounded-sm bg-tint px-3 py-2 text-[15px] leading-relaxed">
                  <Marked s={s} />
                </p>
              </div>
              <div>
                <label
                  htmlFor={`fx-${s.id}`}
                  className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted"
                >
                  {aiText[s.id] && drafts[s.id] === undefined ? (
                    <Sparkles className="size-4" aria-hidden />
                  ) : null}
                  {aiText[s.id] && drafts[s.id] === undefined
                    ? t('Improved by AI')
                    : t('Improved version')}
                </label>
                <textarea
                  id={`fx-${s.id}`}
                  rows={3}
                  value={proposed}
                  onChange={(e) => onDraft(s.id, e.target.value)}
                  placeholder={t('No automatic rewrite. Type your own version here.')}
                  className="mt-1 w-full rounded-sm border-2 border-ink bg-paper p-2 text-[15px] leading-relaxed"
                />
                {open && (
                  <p className="mt-1 text-sm text-muted">
                    {t('Replace the [brackets] with your real numbers before applying.')}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={same || open}
                onClick={() => onApply(s.original, proposed.trim())}
              >
                <Check />
                {t('Apply')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onReject(s.id)}>
                <X />
                {t('Reject')}
              </Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/* ── Recruiter scan ── */
