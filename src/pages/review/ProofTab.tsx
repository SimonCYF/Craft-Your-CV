import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Translate } from '@/i18n';
import { SEVERITY } from './shared';
import type { Issue, Severity } from '@/review/types';
import { PROOF_CATEGORIES } from '@/review/types';

export function ProofTab({
  t,
  issues,
  counts,
}: {
  t: Translate;
  issues: Issue[];
  counts: Record<Severity, number>;
}) {
  return (
    <div className="grid gap-4">
      <div className="rounded-sm border-2 border-ink bg-paper p-5">
        <h2 className="text-2xl font-bold tracking-tight">
          {issues.length
            ? t('{n} things to look at', { n: issues.length })
            : t('No problems found')}
        </h2>
        <p className="mt-1 text-muted">
          {t('{a} to fix now · {b} should be fixed · {c} tips', {
            a: counts.error,
            b: counts.warn,
            c: counts.tip,
          })}
        </p>
        <p className="mt-2 text-sm text-muted">
          {t(
            'This is a rule-based check, not a full dictionary. Your browser’s spell-check will still catch other typos.',
          )}
        </p>
      </div>
      {PROOF_CATEGORIES.map((cat) => {
        const items = issues.filter((i) => i.category === cat);
        return (
          <section key={cat} className="rounded-sm border-2 border-ink bg-paper p-5">
            <h3 className="flex items-center gap-2 text-xl font-semibold">
              {items.length ? (
                <span className="rounded-sm bg-ink px-2 text-base text-paper">{items.length}</span>
              ) : (
                <Check className="size-5 text-emerald-700" aria-label={t('Clear')} />
              )}
              {t(cat)}
            </h3>
            {items.length ? (
              <ul className="mt-3 grid gap-4">
                {items.map((i, k) => (
                  <li key={k} className="text-[15px]">
                    <p>
                      <span
                        className={cn(
                          'mr-2 rounded-sm px-1.5 py-0.5 text-xs font-bold uppercase',
                          SEVERITY[i.severity].cls,
                        )}
                      >
                        {t(SEVERITY[i.severity].label)}
                      </span>
                      <span className="font-bold">{i.message}</span>
                    </p>
                    {(i.where || i.quote) && (
                      <p className="mt-1 rounded-sm bg-tint px-2 py-1 text-muted">
                        {i.where && <span className="font-semibold">{i.where}</span>}
                        {i.where && i.quote ? ': ' : ''}
                        {i.quote && <em>“{i.quote}”</em>}
                      </p>
                    )}
                    {i.fix && (
                      <p className="mt-1">
                        <span className="font-bold">{t('Fix')}:</span> {i.fix}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[15px] text-muted">{t('Nothing found.')}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

/* ── Cover letter ── */
