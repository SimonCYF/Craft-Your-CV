import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/** A part of the CV: the header ('details') or a section id, and optionally one entry (its index in the section's items). */
export interface CvPart { section: string; entry?: number }
export interface PreviewHandle { print: () => void; /** Scroll to a part and flash it */ reveal: (part: CvPart) => void }

/** A4 at 96 dpi. The frame is this wide in page view so the sheet looks like the printed one. */
export const A4_WIDTH = 794;

/** How far to shrink the A4 sheet so its whole width fits the container (1 = no shrinking, also while the width is unknown or hidden). */
export const fitScale = (width: number) => (width > 0 && width < A4_WIDTH ? width / A4_WIDTH : 1);

const PARTS = ':is([data-details], section[aria-labelledby^="h-"], [data-entry])';

/** The part of the CV an element of the drawn page belongs to. */
export function partOf(el: Element): CvPart | null {
  const hit = el.closest('[data-details], section[aria-labelledby^="h-"]');
  if (!hit) return null;
  if (hit.hasAttribute('data-details')) return { section: 'details' };
  const section = hit.getAttribute('aria-labelledby')!.slice(2);
  const entry = el.closest('[data-entry]')?.getAttribute('data-entry');
  return entry == null ? { section } : { section, entry: Number(entry) };
}

/** The elements that draw a part (Sidebar spreads the details over several); none when it is not drawn. */
export function elementsOf(doc: Document, part: CvPart): HTMLElement[] {
  if (part.section === 'details') return [...doc.querySelectorAll<HTMLElement>('[data-details]')];
  const section = doc.getElementById(`h-${part.section}`)?.closest('section');
  const el = part.entry === undefined ? section : section?.querySelector<HTMLElement>(`[data-entry="${part.entry}"]`);
  return el ? [el] : [];
}

const appColour = () => getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim() || '#f2d11a';

/* Added to the drawn page by the editor only, and only for screens: printing uses this same frame */
const editorCss = (accent: string) => `@media screen {
[data-cyc-pick] ${PARTS} { cursor: pointer; outline: 2px solid transparent; outline-offset: 3px; transition: outline-color 150ms cubic-bezier(0.16, 1, 0.3, 1); }
[data-cyc-pick] ${PARTS}:hover:not(:has(${PARTS}:hover)) { outline-color: ${accent}; }
[data-cyc-fill] body > .sheet { min-height: calc(100vh / var(--scale, 1) - 2 * clamp(0px, 4vw, 48px)); }
}
@media (prefers-reduced-motion: reduce) { [data-cyc-pick] ${PARTS} { transition: none; } }`;

/** Scrolls the part into view with some room above it, and flashes it once. */
function show(win: Window, part: CvPart) {
  const els = elementsOf(win.document, part);
  if (!els.length) return;
  const still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  /* Sidebar's wide layout pins its column, which then scrolls by itself */
  const aside = els[0].closest('aside');
  const pinned = !!aside && win.getComputedStyle(aside).position === 'sticky';
  const from = pinned ? aside.getBoundingClientRect().top + aside.clientTop - aside.scrollTop : -win.scrollY;
  (pinned ? aside : win).scrollTo?.({ top: els[0].getBoundingClientRect().top - from - 96, behavior: still ? 'instant' : 'smooth' });
  const accent = appColour();
  const line = { outline: `2px solid ${accent}`, outlineOffset: '3px' };
  for (const el of els) {
    el.animate?.(still ? [line, line] : [{ backgroundColor: `color-mix(in srgb, ${accent} 45%, transparent)`, offset: 0 }], { duration: 900 });
  }
}

interface Props {
  html: string;
  phone: boolean;
  /** Show the sheet at A4 width with dashed lines where a new page is likely to start. */
  pageView?: boolean;
  /** Printable height of one page in px for this template (null = the template does not print as A4 pages). */
  pageHeight?: number | null;
  /** Reports the estimated page count after each redraw (null when the template is not paged). */
  onMeasure?: (pages: number | null) => void;
  /** A click on a part of the CV */
  onPick?: (part: CvPart) => void;
}

/** The live resume. It is the exact page that Download produces, shown in a frame. */
export const Preview = forwardRef<PreviewHandle, Props>(function Preview({ html, phone, pageView = false, pageHeight = null, onMeasure, onPick }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const scroll = useRef(0);
  const [doc, setDoc] = useState(html);
  const loaded = useRef<string | null>(null);
  const printPending = useRef(false);
  const revealPending = useRef<CvPart | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const pickable = !!onPick;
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

  /* A hidden frame cannot scroll: keep the request until it has a size */
  function reveal(part: CvPart) {
    const f = frame.current;
    if (!f?.contentWindow || (typeof ResizeObserver !== 'undefined' && !f.offsetWidth)) { revealPending.current = part; return; }
    revealPending.current = null;
    show(f.contentWindow, part);
  }

  useImperativeHandle(ref, () => ({ reveal: (part) => {
    if (doc === html && loaded.current === html) reveal(part);
    else revealPending.current = part;
  }, print: () => {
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
      d.documentElement.removeAttribute('data-cyc-fill');   // the page count is of the content, not of the filled sheet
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
      d.documentElement.toggleAttribute('data-cyc-fill', paged);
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
  useEffect(() => {
    if (revealPending.current && doc === html && loaded.current === html) reveal(revealPending.current);
  }, [width]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { frame.current?.contentDocument?.documentElement?.toggleAttribute('data-cyc-pick', pickable); }, [pickable]);

  /** Makes the freshly drawn page answer clicks and the pointer. */
  function wire() {
    const d = frame.current?.contentDocument;
    if (!d?.head) return;
    const style = d.createElement('style');
    style.textContent = editorCss(appColour());
    d.head.appendChild(style);
    d.documentElement.toggleAttribute('data-cyc-pick', !!pick.current);
    d.addEventListener('click', (e) => {
      const el = e.target as Element;
      if (el.closest('a, button, input, select, textarea, label, summary, [role="tab"]') || d.getSelection()?.isCollapsed === false) return;
      const part = partOf(el);
      if (part) pick.current?.(part);
    });
  }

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
        wire();
        measure();
        if (revealPending.current && doc === html) reveal(revealPending.current);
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
