import { useMemo } from 'react';
import type { Resume } from '@/model/types';
import { renderResume } from '@/render';
import { A4_WIDTH } from './Preview';

/** A small, non-interactive picture of a resume: the real template, scaled down. */
export function TemplateThumb({ resume, width = 300, eager = false }: { resume: Resume; width?: number; eager?: boolean }) {
  const html = useMemo(() => renderResume(resume, { preview: true, still: true }), [resume]);
  /* Laid out at sheet width so the CV fills the picture. Sidebar only shows its column from 900px. */
  const page = resume.style.template === 'sidebar' ? 900 : A4_WIDTH;
  const scale = width / page;
  return (
    <div className="overflow-hidden rounded-sm border border-edge bg-sheet" style={{ width, height: width * 1.25 }} aria-hidden="true">
      <iframe
        srcDoc={html}
        title=""
        tabIndex={-1}
        loading={eager ? 'eager' : 'lazy'}
        sandbox=""
        className="pointer-events-none origin-top-left border-0"
        style={{ width: page, height: page * 1.25, transform: `scale(${scale})` }}
      />
    </div>
  );
}
