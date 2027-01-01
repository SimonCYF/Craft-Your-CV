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
  const clean = PROOF_CATEGORIES.filter((cat) => !issues.some((i) => i.category === cat));
  const cleanList = (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
      {clean.map((cat) => (
        <li key={cat} className="flex min-w-0 items-center gap-1.5 text-[15px]">
          <Check className="size-5 shrink-0 text-good" aria-label={t('Clear')} />
          {t(cat)}
        </li>
      ))}
    </ul>
  );
  return (
    <div className={cn('grid gap-4', issues.length && 'xl:grid-cols-[320px_minmax(0,1fr)] xl:items-start')}>
      <div className={cn('card p-4 sm:p-5', issues.length && 'xl:sticky xl:top-6')}>
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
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
        {!issues.length && cleanList}
      </div>
      {issues.length > 0 && (
        <div className="grid min-w-0 content-start gap-4">
          {PROOF_CATEGORIES.map((cat) => {
            const items = issues.filter((i) => i.category === cat);
            if (!items.length) return null;
            return (
              <section key={cat} className="card p-4 sm:p-5">
                <h3 className="flex items-center gap-2 text-lg font-semibold">
                  <span className="rounded-full bg-ink px-2.5 text-sm text-paper">{items.length}</span>
                  {t(cat)}
                </h3>
                <ul className="mt-2 grid gap-3">
                  {items.map((i, k) => (
                    <li key={k} className="text-[15px]">
                      <p>
                        <span
                          className={cn(
                            'mr-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold',
                            SEVERITY[i.severity].cls,
                          )}
                        >
                          {t(SEVERITY[i.severity].label)}
                        </span>
                        <span className="font-bold">{i.message}</span>
                      </p>
                      {(i.where || i.quote) && (
                        <p className="mt-1 rounded-md bg-tint px-3 py-1.5 wrap-anywhere text-muted">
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
              </section>
            );
          })}
          {clean.length > 0 && (
            <section className="card p-4 sm:p-5">
              <h3 className="text-lg font-semibold">{t('No problems found')}</h3>
              {cleanList}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Cover letter ── */
