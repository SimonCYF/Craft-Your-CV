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
  const list = (title: string, xs: string[], empty: string) => (
    <section className="rounded-sm border-2 border-ink bg-paper p-5">
      <h3 className="text-xl font-semibold">{title}</h3>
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
      <div className="flex flex-wrap items-center gap-5 rounded-sm border-2 border-ink bg-paper p-5">
        <p className="grid size-24 shrink-0 place-items-center rounded-sm border-2 border-ink bg-ink text-center text-paper">
          <span className="text-3xl font-extrabold leading-none">
            {scan.totalSeconds}s
            <span className="block text-xs font-semibold">{t('first scan')}</span>
          </span>
        </p>
        <div className="min-w-56 flex-1">
          <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Eye aria-hidden />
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

      <section className="rounded-sm border-2 border-ink bg-paper p-5">
        <h3 className="text-xl font-semibold">{t('What a recruiter sees, in order')}</h3>
        <ol className="mt-3 grid gap-4">
          {scan.stops.map((s) => (
            <li key={s.order} className="grid gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="grid size-7 place-items-center rounded-sm bg-ink font-bold text-paper">
                  {s.order}
                </span>
                <span className="font-bold">{t(s.area)}</span>
                <span
                  className={cn(
                    'rounded-sm px-1.5 text-xs font-bold uppercase',
                    LEVEL[s.level].cls,
                  )}
                >
                  {t(LEVEL[s.level].label)}
                </span>
                <span className="ml-auto text-sm text-muted">{s.seconds}s</span>
              </div>
              <div className="h-2 rounded-sm bg-rule" aria-hidden>
                <div
                  className="h-full rounded-sm bg-ink"
                  style={{ width: `${Math.min(100, (s.seconds / 2) * 100)}%` }}
                />
              </div>
              <p className="rounded-sm bg-sand px-3 py-2 text-[15px] italic">{s.saw}</p>
              <p className="text-[15px] text-muted">{t(s.note)}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {list(
          t('Strengths they notice'),
          scan.strengths,
          t('Nothing stands out yet. Start with the tips below.'),
        )}
        {list(t('Weak spots'), scan.weaknesses, t('No weak spots in the first scan.'))}
      </div>

      <section className="rounded-sm border-2 border-ink bg-paper p-5">
        <h3 className="text-xl font-semibold">{t('Easily overlooked')}</h3>
        <p className="mt-1 text-[15px] text-muted">
          {t('Good content that sits outside the scan path, so it is likely to be missed.')}
        </p>
        {scan.overlooked.length ? (
          <ul className="mt-3 grid gap-3">
            {scan.overlooked.map((o, i) => (
              <li key={i} className="rounded-sm bg-sand px-3 py-2 text-[15px]">
                <p className="italic">“{o.text}”</p>
                <p className="text-muted">{t(o.why)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[15px] text-muted">{t('Nothing important is hidden.')}</p>
        )}
      </section>

      {list(t('Make it easier to scan'), scan.tips, t('No changes needed.'))}
    </div>
  );
}

/* ── Proofread ── */
