import { useEffect, useRef, useState } from 'react';
import { ScanPage } from '@/components/ScanPage';
import { cn } from '@/lib/utils';
import type { Translate } from '@/i18n';
import type { Resume } from '@/model/types';
import type { ScanReport } from '@/review/types';

const LEVEL: Record<string, { label: string; cls: string }> = {
  strong: { label: 'Strong', cls: 'bg-ink text-paper' },
  ok: { label: 'Seen', cls: 'bg-tint border border-rule' },
  weak: { label: 'Weak', cls: 'bg-accent text-on-accent' },
  missed: { label: 'Missing', cls: 'bg-accent text-on-accent' },
};

export function ScanTab({ t, scan, resume }: { t: Translate; scan: ScanReport; resume: Resume }) {
  /* The page is drawn at a fixed size, so it has to be told how wide its column is */
  const column = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(288);
  useEffect(() => {
    if (!column.current || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(([entry]) => { if (entry.contentRect.width) setWidth(Math.min(460, Math.floor(entry.contentRect.width))); });
    watch.observe(column.current);
    return () => watch.disconnect();
  }, []);

  const list = (title: string, xs: string[], empty?: string) =>
    (xs.length > 0 || empty) && (
      <section>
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
    <div className="grid gap-6 lg:grid-cols-[minmax(0,460px)_minmax(20rem,1fr)] lg:items-start lg:gap-8">
      <div ref={column} className="flex min-w-0 justify-center">
        <ScanPage resume={resume} scan={scan} width={width} />
      </div>

      <div className="grid min-w-0 content-start gap-6 wrap-anywhere">
        <div>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{t(scan.verdict)}</h2>
          <p className="mt-2 text-sm text-muted">
            {t(
              'Recruiters spend about 6–10 seconds on a first pass. Here is the path their eyes follow, and what they take in. About {n}% of your words are seen.',
              { n: scan.seenPercent },
            )}
          </p>
        </div>

        <section>
          <h3 className="text-lg font-semibold">{t('What a recruiter sees, in order')}</h3>
          <ol className="mt-2 grid gap-3">
            {scan.stops.map((s) => (
              <li key={s.order} className="grid grid-cols-[1.5rem_minmax(0,1fr)] text-[15px]">
                <span className="font-bold">{s.order}.</span>
                <div>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold">{t(s.area)}</span>
                    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', LEVEL[s.level].cls)}>
                      {t(LEVEL[s.level].label)}
                    </span>
                    <span className="text-sm text-muted">{s.seconds}s</span>
                  </p>
                  {!s.find.length && <p className="italic">{s.saw}</p>}
                  <p className="text-sm text-muted">{t(s.note)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {list(t('Weak spots'), scan.weaknesses, t('No weak spots in the first scan.'))}
        {list(t('Make it easier to scan'), scan.tips)}
        {list(t('Strengths they notice'), scan.strengths)}
        {scan.overlooked.length > 0 && (
          <section>
            <h3 className="text-lg font-semibold">{t('Easily overlooked')}</h3>
            <p className="mt-1 text-[15px] text-muted">
              {t('Good content that sits outside the scan path, so it is likely to be missed.')}
            </p>
            <ul className="mt-3 grid gap-3 text-[15px]">
              {scan.overlooked.map((o, i) => (
                <li key={i}>
                  <p className="italic">“{o.text}”</p>
                  <p className="text-muted">{t(o.why)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
