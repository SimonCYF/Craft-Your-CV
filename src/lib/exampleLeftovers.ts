import type { Resume } from '@/model/types';
import { exampleResume } from '@/model/presets';

/* Finds text that came from the built-in example (instruction sentences and made-up names) and is still in a resume.
   Generic values a real person could have (Software Engineer, English, Java, GitHub…) are never flagged. */

export interface Leftover { where: string; text: string }

const FAKE = ['Example Sdn Bhd', 'Sample Consulting', 'Example University', 'Example Cloud Certification', 'Another Certificate', 'you@example.com', 'Software Engineer (example resume)', 'Alex Tan'];
const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const wordCount = (s: string) => (s.match(/\p{L}+/gu) ?? []).length;
/** Instruction sentences: end with a period, or are long enough to be prose. A stack like "Java · React · PostgreSQL" is not. */
const isSentence = (s: string) => /\.$/.test(s.trim()) || (s.trim().length >= 25 && wordCount(s) >= 4);

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
}

let cache: { whole: Set<string>; long: string[] } | null = null;
function known() {
  if (cache) return cache;
  const whole = new Set(FAKE.map(norm));
  const long: string[] = [];
  const ex = exampleResume();
  for (const s of [...strings(ex.profile), ...strings(ex.sections.map((x) => ({ ...x, id: '' })))]) {
    const n = norm(s);
    if (!n || !isSentence(s)) continue;
    if (n.length >= 25) long.push(n); else whole.add(n);
  }
  cache = { whole, long };
  return cache;
}

function isLeftover(text: string): boolean {
  const n = norm(text);
  if (!n) return false;
  const { whole, long } = known();
  return whole.has(n) || /example\.com/.test(n) || long.some((l) => n.includes(l));
}

/** Fixed words used in locations; pass `tr` (the app's t) to show them in the person's language. Section titles and entry names are the person's own words. */
export const LOCATION_LABELS = ['Your details', 'Name', 'Job title', 'Line under your name', 'About you', 'Place', 'Email', 'Phone', 'Footer', 'Web address', 'Text beside the code', 'Link', 'Note', 'Headline', 'Paragraph', 'Fact', 'Title', 'Organisation', 'Dates', 'Description', 'Bullet', 'Project', 'Tools', 'Group', 'Item', 'Caption'];

export function findExampleLeftovers(r: Resume, tr: (s: string) => string = (s) => s): Leftover[] {
  const found: Leftover[] = [];
  const fixed = new Set(LOCATION_LABELS);
  const add = (path: (string | undefined)[], text: string | undefined) => {
    if (text && isLeftover(text)) found.push({ where: path.filter(Boolean).map((x) => (fixed.has(x as string) ? tr(x as string) : x)).join(' › '), text: text.trim() });
  };
  const p = r.profile;
  const me = 'Your details';
  add([me, 'Name'], p.fullName); add([me, 'Job title'], p.title); add([me, 'Line under your name'], p.headline);
  add([me, 'About you'], p.summary); add([me, 'Place'], p.location); add([me, 'Email'], p.email); add([me, 'Phone'], p.phone);
  add([me, 'Footer'], p.footerNote); add([me, 'Web address'], p.qrUrl); add([me, 'Text beside the code'], p.qrLabel);
  p.links.forEach((l) => { add([me, 'Link', l.label], l.label); add([me, 'Link', l.label], l.url); });
  for (const s of r.sections) {
    const t = s.title || s.type;
    add([t, 'Note'], s.note);
    if (s.type === 'text') {
      add([t, 'Headline'], s.lead); add([t, 'Paragraph'], s.body);
      s.facts.forEach((f) => { add([t, f.label || 'Fact'], f.label); add([t, f.label || 'Fact'], f.value); });
    } else if (s.type === 'timeline') {
      s.items.forEach((i) => {
        const e = i.title || i.org;
        add([t, e, 'Title'], i.title); add([t, e, 'Organisation'], i.org); add([t, e, 'Dates'], i.when); add([t, e, 'Place'], i.where); add([t, e, 'Description'], i.body);
        i.bullets.forEach((b) => add([t, e, 'Bullet'], b));
        i.points.forEach((pt) => {
          const n = pt.title || 'Project';
          add([t, e, n, 'Title'], pt.title); add([t, e, n], pt.desc); add([t, e, n, 'Tools'], pt.stack);
          pt.bullets.forEach((b) => add([t, e, n, 'Bullet'], b));
        });
      });
    } else if (s.type === 'tags') {
      s.groups.forEach((g) => { add([t, g.name || 'Group'], g.name); g.items.forEach((x) => add([t, g.name || 'Group'], x)); });
    } else if (s.type === 'levels') {
      s.items.forEach((i) => { add([t, i.name], i.name); add([t, i.name], i.label); });
    } else if (s.type === 'links') {
      s.items.forEach((i) => { add([t, i.name || 'Item'], i.name); add([t, i.name || 'Item'], i.url); add([t, i.name || 'Item'], i.meta); add([t, i.name || 'Item'], i.desc); });
    } else if (s.type === 'gallery') {
      s.items.forEach((i) => add([t, 'Caption'], i.caption));
    }
  }
  return found;
}
