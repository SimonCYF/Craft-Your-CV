import { useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Translate } from '@/i18n';
import { bandClass, bandLabel, jumpFor, ScoreRing, type JumpTo } from './shared';
import type { CategoryScore, Priority } from '@/review/types';

export function ScoreTab({
  t,
  overall,
  categories,
  priorities,
  hasAd,
  onJump,
}: {
  t: Translate;
  overall: number;
  categories: CategoryScore[];
  priorities: Priority[];
  hasAd: boolean;
  onJump: (to: JumpTo) => void;
}) {
  const [all, setAll] = useState(false);
  const bar = (score: number, className: string) => (
    <div
      className={cn('overflow-hidden rounded-full bg-rule', className)}
      role="img"
      aria-label={`${score} / 100, ${t(bandLabel(score))}`}
    >
      <div className="h-full rounded-full bg-ink" style={{ width: `${score}%` }} />
    </div>
  );
  return (
    <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)] xl:items-start">
      <div className="card p-4 sm:p-5 xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto">
        <div className="flex items-center gap-4 sm:gap-5 xl:flex-col xl:gap-3 xl:text-center">
        <ScoreRing value={overall} className="xl:size-32">{overall}</ScoreRing>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {t('Overall score')}: {overall}/100{' '}
            <span className="inline-block rounded-full border border-field px-2.5 align-middle text-sm font-semibold">
              {t(bandLabel(overall))}
            </span>
          </h2>
          <p className="mt-1 text-muted">
            {overall >= 80
              ? t('Strong. A few polish items remain.')
              : overall >= 60
                ? t('Decent, but clear gaps will cost you interviews.')
                : overall >= 40
                  ? t('Weak. Work through the fixes below, starting with the lowest scores.')
                  : t('This resume needs a rewrite before you apply.')}
          </p>
          {!hasAd && (
            <p className="mt-1 text-sm text-muted">
              {t('Add a job advert to include skills relevance for a specific role.')}
            </p>
          )}
        </div>
        </div>
        <ul className="mt-4 grid gap-x-6 gap-y-2.5 border-t max-sm:hidden border-rule pt-4 md:grid-cols-2 xl:grid-cols-1">
          {categories.map((c) => (
            <li key={c.id} className="min-w-0">
              <p className="flex items-baseline justify-between gap-2 text-sm">
                <span className="min-w-0 font-semibold wrap-anywhere">{t(c.label)}</span>
                <span className="tabular shrink-0 font-bold">{c.score}</span>
              </p>
              {bar(c.score, 'mt-1 h-1.5')}
            </li>
          ))}
        </ul>
      </div>
      <div className="grid min-w-0 content-start gap-4">
      {priorities.length > 0 && (
        <section className="card border-l-4 border-l-accent p-4 sm:p-5" aria-labelledby="prio-h">
          <h3 id="prio-h" className="text-lg font-semibold">
            {t('Fix these first')}
          </h3>
          <p className="mt-1 text-[15px]">
            {t('The three changes that would lift your overall score the most.')}
          </p>
          <ol className="mt-3 grid gap-3">
            {priorities.slice(0, 3).map((p, i) => (
              <li key={i} className="grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-2 text-[15px] sm:grid-cols-[auto_1fr_auto]">
                <span className="grid size-7 place-items-center rounded-full bg-ink font-bold text-paper">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-bold">{t(p.text)}</p>
                  <p className="text-sm">
                    {t(p.category)} ·{' '}
                    <span className="font-bold">
                      +{p.gain} {t('points')}
                    </span>
                  </p>
                </div>
                <Button size="sm" className="col-start-2 justify-self-start sm:col-start-3" onClick={() => onJump(jumpFor(categories, p.category))}>
                  {t('Go fix it')}
                </Button>
              </li>
            ))}
          </ol>
        </section>
      )}
      <Button
        variant="ghost"
        className="justify-self-start"
        aria-expanded={all}
        aria-controls="score-detail"
        onClick={() => setAll((v) => !v)}
      >
        <ChevronDown className={cn(all && 'rotate-180')} />
        {all ? t('Hide details') : t('See all')}
      </Button>
      <div id="score-detail" hidden={!all} className={all ? 'grid gap-4' : undefined}>
        {categories.map((c) => (
          <article key={c.id} className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h3 className="text-lg font-semibold">{t(c.label)}</h3>
              <p
                className={cn(
                  'rounded-full border border-transparent px-2.5 text-sm font-semibold',
                  bandClass(c.score),
                )}
              >
                {c.score}/100 · {t(bandLabel(c.score))}
              </p>
            </div>
            <p className="text-sm text-muted">
              {t('Counts for {n}% of the overall score', { n: c.weight })}
            </p>
            {bar(c.score, 'mt-2 h-2')}
            <p className="mt-2 font-semibold">{t(c.verdict)}</p>

            <h4 className="mt-4 text-sm font-semibold text-muted">
              {t('Why this score')}
            </h4>
            <ul className="mt-1 grid gap-1.5">
              {c.findings.map((f, i) => (
                <li key={i} className="flex gap-2 text-[15px]">
                  {f.ok ? (
                    <Check
                      className="mt-0.5 size-4 shrink-0 text-good"
                      aria-label={t('Good')}
                    />
                  ) : (
                    <X className="mt-0.5 size-4 shrink-0 text-bad" aria-label={t('Problem')} />
                  )}
                  <span>{t(f.text)}</span>
                </li>
              ))}
            </ul>

            {c.examples.length > 0 && (
              <>
                <h4 className="mt-4 text-sm font-semibold text-muted">
                  {t('From your resume')}
                </h4>
                <ul className="mt-1 grid gap-3">
                  {c.examples.map((e, i) => (
                    <li key={i} className="rounded-md bg-tint px-3 py-2 text-[15px]">
                      <p className="italic">“{e.quote}”</p>
                      <p className="text-sm text-muted">{e.where}</p>
                      {e.rewrite && (
                        <p className="mt-1">
                          <span className="font-bold">{t('Try')}:</span> {e.rewrite}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {c.fixes.length > 0 && (
              <>
                <h4 className="mt-4 text-sm font-semibold text-muted">
                  {t('How to improve it')}
                </h4>
                <ol className="mt-1 grid list-decimal gap-1.5 pl-5 text-[15px]">
                  {c.fixes.map((x, i) => (
                    <li key={i}>{t(x)}</li>
                  ))}
                </ol>
              </>
            )}
          </article>
        ))}
      </div>
      </div>
    </div>
  );
}
