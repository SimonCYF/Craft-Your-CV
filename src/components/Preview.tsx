import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface PreviewHandle { print: () => void }

/** A4 at 96 dpi. The frame is this wide in page view so the sheet looks like the printed one. */
export const A4_WIDTH = 794;

/** How far to shrink the A4 sheet so its whole width fits the container (1 = no shrinking, also while the width is unknown or hidden). */
export const fitScale = (width: number) => (width > 0 && width < A4_WIDTH ? width / A4_WIDTH : 1);

interface Props {
  html: string;
  phone: boolean;
  /** Show the sheet at A4 width with dashed lines where a new page is likely to start. */
  pageView?: boolean;
  /** Printable height of one page in px for this template (null = the template does not print as A4 pages). */
  pageHeight?: number | null;
  /** Reports the estimated page count after each redraw (null when the template is not paged). */
  onMeasure?: (pages: number | null) => void;
}

/** The live resume. It is the exact page that Download produces, shown in a frame. */
export const Preview = forwardRef<PreviewHandle, Props>(function Preview({ html, phone, pageView = false, pageHeight = null, onMeasure }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const scroll = useRef(0);
  const [doc, setDoc] = useState(html);
  const loaded = useRef<string | null>(null);
  const printPending = useRef(false);
  const paged = pageView && !phone && !!pageHeight;
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);   // 0 while hidden (the other pane on a phone)
  const scale = paged ? fitScale(width) : 1;
  useEffect(() => {
    if (!box.current || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  /* Redraw a moment after typing stops, and put the reader back where they were */
  useEffect(() => {
    const t = window.setTimeout(() => {
      try { scroll.current = frame.current?.contentWindow?.scrollY ?? 0; } catch { scroll.current = 0; }
      setDoc(html);
    }, 250);
    return () => window.clearTimeout(t);
  }, [html]);

  useImperativeHandle(ref, () => ({ print: () => {
    if (doc === html && loaded.current === html) {
      requestAnimationFrame(() => frame.current?.contentWindow?.print());
    } else {
      printPending.current = true;
      setDoc(html);
    }
  } }), [doc, html]);

  /** Measure the drawn page, report how many sheets it fills, and mark each break. */
  function measure() {
    try {
      const f = frame.current;
      const d = f?.contentDocument;
      if (!f || !d) return;
      d.querySelectorAll('[data-page-guide]').forEach((n) => n.remove());
      if (!paged || !pageHeight) { onMeasure?.(null); return; }   // a count taken at any other width would be wrong
      if (typeof ResizeObserver !== 'undefined' && !f.offsetWidth) return;   // hidden: measured when shown
      const guide = getComputedStyle(document.documentElement).getPropertyValue('--color-guide').trim() || 'red';
      const sheet = getComputedStyle(document.documentElement).getPropertyValue('--color-sheet').trim() || 'white';
      /* A document is never shorter than its frame, and a scaled frame is very tall: collapse it while reading the height */
      const was = f.style.height;
      f.style.height = '0';
      const height = d.documentElement.scrollHeight;
      f.style.height = was;
      const n = Math.max(1, Math.ceil((height - 2) / pageHeight));
      onMeasure?.(n);
      for (let k = 1; k < n; k++) {
        const line = d.createElement('div');
        line.setAttribute('data-page-guide', '');
        line.setAttribute('aria-hidden', 'true');
        line.style.cssText = `position:absolute;left:0;right:0;top:${k * pageHeight}px;border-top:2px dashed ${guide};z-index:2147483647;pointer-events:none`;
        const label = d.createElement('span');
        label.textContent = `Page ${k + 1} starts about here`;
        label.style.cssText = `position:absolute;right:6px;top:2px;font:700 11px/1.4 sans-serif;color:${guide};background:${sheet};padding:0 6px;border-radius:3px`;
        line.appendChild(label);
        d.body.appendChild(line);
      }
    } catch { /* frame not ready */ }
  }

  /* Page view toggled, template changed or frame resized (or first shown) without a redraw of the document */
  useEffect(measure, [paged, pageHeight, width]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={box} className="relative min-w-0 flex-1 overflow-hidden">
    <iframe
      ref={frame}
      srcDoc={doc}
      title="Resume preview"
      sandbox="allow-scripts allow-same-origin allow-modals allow-popups"
      onLoad={() => {
        loaded.current = doc;
        try { frame.current?.contentWindow?.scrollTo({ top: scroll.current, behavior: 'instant' as ScrollBehavior }); } catch { /* frame not ready */ }
        measure();
        if (printPending.current && doc === html) {
          printPending.current = false;
          frame.current?.contentWindow?.print();
        }
      }}
      className={cn('h-full border-0 bg-sheet', paged && 'shadow-[0_0_0_1px_var(--color-edge)]', scale < 1 ? 'absolute left-0 top-0 origin-top-left' : 'mx-auto block')}
      style={scale < 1
        ? { width: A4_WIDTH, height: `${100 / scale}%`, transform: `scale(${scale})` }
        : { width: phone ? 390 : paged ? A4_WIDTH : '100%', maxWidth: '100%' }}
    />
    </div>
  );
});
