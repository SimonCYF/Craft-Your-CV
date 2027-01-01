import type { Resume } from '../model/types';
import { kind, type SectionKind } from './facts';
import type { ScanReport, ScanStop } from './types';

/* Draws the recruiter's path onto a rendered resume page. Only DOM nodes are made from CV text, never HTML strings, so it stays inert. */

const FADE = 0.6;
const css = (end: number) => `
mark.scan { background: linear-gradient(var(--scan, #f2d11a), var(--scan, #f2d11a)) no-repeat left / 0% 100%; color: inherit; -webkit-box-decoration-break: clone; box-decoration-break: clone;
  animation: cyc-sweep var(--for) linear var(--at) both, cyc-ink var(--for) linear var(--at) both; }
@keyframes cyc-sweep { to { background-size: 100% 100%; } }
@keyframes cyc-ink { to { color: #262626; } }
cyc-rest, body img, body *::before, body *::after { animation: cyc-dim ${FADE}s ease ${end}s forwards; }
body *:not(mark, cyc-rest, img) { animation: cyc-rule ${FADE}s ease ${end}s forwards; }
@keyframes cyc-dim { to { opacity: .25; } }
@keyframes cyc-rule { to { border-color: rgb(128 128 128 / .15); } }
/* A still frame: nothing in the page may wait for a scroll to appear */
.reveal { opacity: 1 !important; transform: none !important; }
/* As when printed: no buttons. Bold is drawn tighter so the whole path fits the first screen */
[data-action="print"], .actions { display: none !important; }
.hero { min-height: 0 !important; padding-block: 28px !important; }
.section { padding-block: 24px !important; }
body:has(.hero) { zoom: .8; }
@media (prefers-reduced-motion: reduce) {
  mark.scan { animation: none !important; background-size: 100% 100%; color: #262626; }
  cyc-rest, body img, body *::before, body *::after { animation: none !important; opacity: .25; }
  body *:not(mark, cyc-rest, img) { border-color: rgb(128 128 128 / .15) !important; }
}`;

const SKIP = 'mark, script, style, svg, h2, .note';
const HEADER = '.top, .hero, .side';

const textNodes = (root: Element, skip: string): Text[] => {
  const walk = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: Text[] = [];
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    if (n.data.trim() && !n.parentElement!.closest(skip)) out.push(n);
  }
  return out;
};

function wrap(node: Text, tag: string): HTMLElement {
  const el = node.ownerDocument.createElement(tag);
  node.replaceWith(el);
  el.append(node);
  return el;
}

/** Marks the first unmarked occurrence of `text` inside the scopes; any run of whitespace matches any other. */
function markFirst(scopes: Element[], text: string): HTMLElement | null {
  const words = text.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const edge = '[\\p{L}\\p{N}+#]';   // "Java" is not inside "JavaScript", nor "C" inside "C++"
  const re = new RegExp(`(?<!${edge})${words.join('\\s+')}(?!${edge})`, 'u');
  for (const scope of scopes) {
    for (const node of textNodes(scope, SKIP)) {
      const hit = re.exec(node.data);
      if (!hit) continue;
      const found = node.splitText(hit.index);
      found.splitText(hit[0].length);
      const mark = wrap(found, 'mark');
      mark.className = 'scan';
      return mark;
    }
  }
  return null;
}

/** Where on the page a stop looks. */
function scopes(doc: Document, resume: Resume, stop: ScanStop): Element[] {
  const sections = (k: SectionKind | 'skills-like') => resume.sections
    .filter((s) => (k === 'skills-like' ? (s.type === 'tags' || s.type === 'levels') && kind(s) !== 'languages' : kind(s) === k))
    .map((s) => doc.getElementById(`h-${s.id}`)?.closest('section'))
    .filter((e): e is HTMLElement => !!e);
  const all = (sel: string) => [...doc.body.querySelectorAll(sel)];
  switch (stop.area) {
    case 'Name and title': return all(HEADER);
    case 'Summary (opening line only)': return resume.profile.summary.trim() ? all('.top, .hero, .intro') : sections('summary');
    case 'Latest role':
    case 'Previous role': return sections('experience');
    case 'Education': return sections('education');
    case 'Skills': return sections('skills-like');
    default: return [];
  }
}

export function markScan(html: string, scan: ScanReport, resume: Resume): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let at = 0;
  for (const stop of scan.stops) {
    const marks: HTMLElement[] = [];
    const where = scopes(doc, resume, stop);
    for (const text of stop.find) {
      const mark = markFirst(where, text);
      if (mark) marks.push(mark);
      else if (stop.area === 'Name and title' && text === resume.profile.fullName) {
        /* Bold sets the name over two lines */
        for (const h1 of doc.body.querySelectorAll('h1')) for (const n of textNodes(h1, SKIP)) { const m = wrap(n, 'mark'); m.className = 'scan'; marks.push(m); }
      }
    }
    const each = stop.seconds / marks.length;
    marks.forEach((m, i) => m.setAttribute('style', `--at:${+(at + i * each).toFixed(3)}s;--for:${+each.toFixed(3)}s`));
    at += stop.seconds;
  }
  /* A custom element, so no template selector (".when span") restyles the wrapped text */
  for (const node of textNodes(doc.body, 'mark, script, style, svg')) wrap(node, 'cyc-rest');
  const style = doc.createElement('style');
  style.textContent = css(+at.toFixed(3));
  doc.head.append(style);
  return '<!doctype html>\n' + doc.documentElement.outerHTML;
}
