import { Eye } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Translate } from '@/i18n';
import type { ScanReport } from '@/review/types';

const LEVEL: Record<string, { label: string; cls: string }> = {
  strong: { label: 'Strong', cls: 'bg-ink text-paper' },
  ok: { label: 'Seen', cls: 'bg-tint border border-rule' },
  weak: { label: 'Weak', cls: 'bg-accent' },
  missed: { label: 'Missing', cls: 'bg-accent' },
};

export function ScanTab({ t, scan }: { t: Translate; scan: ScanReport }) {
  const list = (title: string, xs: string[], empty: string, className?: string) => (
    <section className={cn('card p-4 sm:p-5', className)}>
      <h3 className="text-lg font-semibold">{title}</h3>
      {xs.length ? (
        <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-[15px]">
          {xs.map((x, i) => (
            <li key={i}>{t(x)}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[15px] text-muted">{empty}</p>
      )}
    </section>
  );
  return (
    <div className="grid gap-4">
      <div className="card flex items-center gap-4 p-4 sm:gap-5 sm:p-5">
        <p className="grid size-20 shrink-0 place-items-center rounded-full bg-ink text-center text-paper sm:size-24">
          <span className="text-2xl font-extrabold leading-none sm:text-3xl">
            {scan.totalSeconds}s
            <span className="block text-xs font-semibold">{t('first scan')}</span>
          </span>
        </p>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight wrap-anywhere sm:text-2xl">
            <Eye aria-hidden className="shrink-0 max-sm:hidden" />
            {t('Recruiter simulation')}
          </h2>
          <p className="mt-1 font-semibold">{t(scan.verdict)}</p>
          <p className="mt-1 text-sm text-muted">
            {t(
              'Recruiters spend about 6–10 seconds on a first pass. Here is the path their eyes follow, and what they take in. About {n}% of your words are seen.',
              { n: scan.seenPercent },
            )}
          </p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
        <div className="grid min-w-0 content-start gap-4">
          <section className="card p-4 sm:p-5">
            <h3 className="text-lg font-semibold">{t('What a recruiter sees, in order')}</h3>
            <ol className="mt-3">
              {scan.stops.map((s) => (
                <li key={s.order} className="group flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink font-bold text-paper">
                      {s.order}
                    </span>
                    <span aria-hidden className="w-px flex-1 bg-field group-last:hidden" />
                  </div>
                  <div className="grid min-w-0 flex-1 content-start gap-1 pb-4 group-last:pb-0">
                    <div className="flex min-h-7 flex-wrap items-center gap-2">
                      <span className="font-bold">{t(s.area)}</span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                          LEVEL[s.level].cls,
                        )}
                      >
                        {t(LEVEL[s.level].label)}
                      </span>
                      <span className="ml-auto text-sm text-muted">{s.seconds}s</span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-rule" aria-hidden>
                      <div
                        className="h-full rounded-full bg-ink"
                        style={{ width: `${Math.min(100, (s.seconds / 2) * 100)}%` }}
                      />
                    </div>
                    <p className="text-[15px] italic wrap-anywhere">{s.saw}</p>
                    <p className="text-sm text-muted">{t(s.note)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="card p-4 sm:p-5">
            <h3 className="text-lg font-semibold">{t('Easily overlooked')}</h3>
            <p className="mt-1 text-[15px] text-muted">
              {t('Good content that sits outside the scan path, so it is likely to be missed.')}
            </p>
            {scan.overlooked.length ? (
              <ul className="mt-3 grid gap-3">
                {scan.overlooked.map((o, i) => (
                  <li key={i} className="rounded-md bg-tint px-3 py-2 text-[15px] wrap-anywhere">
                    <p className="italic">“{o.text}”</p>
                    <p className="text-muted">{t(o.why)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[15px] text-muted">{t('Nothing important is hidden.')}</p>
            )}
          </section>
        </div>

        <div className="grid min-w-0 content-start gap-4 md:grid-cols-2 xl:grid-cols-1">
          {list(
            t('Strengths they notice'),
            scan.strengths,
            t('Nothing stands out yet. Start with the tips below.'),
          )}
          {list(t('Weak spots'), scan.weaknesses, t('No weak spots in the first scan.'))}
          {list(t('Make it easier to scan'), scan.tips, t('No changes needed.'), 'md:col-span-2 xl:col-span-1')}
        </div>
      </div>
    </div>
  );
}

/* ── Proofread ── */
