import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useT } from '@/i18n';
import type { Resume } from '@/model/types';
import { renderResume } from '@/render';
import { markScan } from '@/review/scanMarks';
import type { ScanReport } from '@/review/types';
import { A4_WIDTH } from './Preview';
import { Button } from './ui/button';

/** A resume page with a highlighter following what a recruiter reads first. Plays once it is on screen. */
export function ScanPage({ resume, scan, width, height = Math.round((width * 297) / 210) }: { resume: Resume; scan: ScanReport; width: number; height?: number }) {
  const t = useT();
  const html = useMemo(() => markScan(renderResume(resume, { preview: true, still: true }), scan, resume), [resume, scan]);
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  const [run, setRun] = useState(0);
  /* Same sheet widths as TemplateThumb: Sidebar only shows its column from 900px */
  const page = resume.style.template === 'sidebar' ? 900 : A4_WIDTH;
  const scale = width / page;

  useEffect(() => {
    if (seen || !box.current) return;
    const watch = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setSeen(true); }, { threshold: 0.25 });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [seen]);

  return (
    <div className="grid justify-items-center gap-1" style={{ width }}>
      {/* The same facts are listed as text beside it */}
      <div ref={box} className="overflow-hidden rounded-sm border border-edge bg-sheet" style={{ width, height }} aria-hidden="true" inert>
        {seen && (
          <iframe
            key={run}
            srcDoc={html}
            title=""
            tabIndex={-1}
            sandbox=""
            className="pointer-events-none origin-top-left border-0"
            style={{ width: page, height: height / scale, transform: `scale(${scale})` }}
          />
        )}
      </div>
      <Button variant="ghost" size="sm" className="text-muted" onClick={() => setRun((n) => n + 1)}>
        <RotateCcw aria-hidden />
        {t('Play again')}
      </Button>
    </div>
  );
}
