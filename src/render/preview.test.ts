import { describe, expect, it } from 'vitest';
import type { Resume, Section, TemplateId } from '@/model/types';
import { demoResume } from '@/model/presets';
import { elementsOf, partOf } from '@/components/Preview';
import { renderResume, TEMPLATES } from '.';

const base = { note: '' };
const job = { title: '', org: '', when: '', where: '', body: '', logo: '', bullets: [], points: [] };
/* Every section type, each with an empty first entry that the templates leave out */
const sections: Section[] = [
  { ...base, id: 'about', type: 'text', title: 'About', lead: 'Hello', body: 'Body', facts: [{ label: '', value: '' }, { label: 'Notice', value: '1 month' }] },
  { ...base, id: 'work', type: 'timeline', title: 'Experience', items: [job, { ...job, title: 'Engineer' }] },
  { ...base, id: 'skills', type: 'tags', title: 'Skills', groups: [{ name: '', items: [] }, { name: 'Core', items: ['Java'] }] },
  { ...base, id: 'certs', type: 'links', title: 'Certificates', items: [{ name: '', url: '', meta: '', desc: '' }, { name: 'AWS', url: 'aws.amazon.com', meta: '', desc: '' }] },
  { ...base, id: 'langs', type: 'levels', title: 'Languages', items: [{ name: '', label: '', level: 0 }, { name: 'Malay', label: '', level: 5 }] },
  { ...base, id: 'shots', type: 'gallery', title: 'Portfolio', items: [{ image: '', caption: '' }, { image: 'data:image/png;base64,AA', caption: 'One' }] },
];

const resume = (template: TemplateId): Resume => {
  const r = demoResume();
  return { ...r, style: { ...r.style, template }, sections };
};
const strip = (html: string) => html.replace(/ data-(entry="\d+"|details="")/g, '');
const draw = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe.each(TEMPLATES.map((t) => t.id))('%s preview hooks', (template) => {
  const preview = renderResume(resume(template), { preview: true });
  const download = renderResume(resume(template));
  const doc = draw(preview);

  it('never reaches the download, and changes nothing else in the preview', () => {
    const body = (html: string) => draw(html).body;
    expect(body(download).querySelectorAll('[data-entry], [data-details]')).toHaveLength(0);
    const plain = body(download);
    plain.querySelector('.print-btn')?.remove();   // Classic has no print button in the preview
    expect(strip(body(preview).innerHTML).replace(/\s+/g, ' ')).toBe(plain.innerHTML.replace(/\s+/g, ' '));
  });

  it('finds every entry by its place in the resume, and back again', () => {
    for (const s of sections) {
      const [el] = elementsOf(doc, { section: s.id, entry: 1 });
      expect(el, s.id).toBeDefined();
      expect(partOf(el.querySelector('*') ?? el)).toEqual({ section: s.id, entry: 1 });
      expect(elementsOf(doc, { section: s.id, entry: 0 })).toHaveLength(0);
      expect(partOf(doc.getElementById(`h-${s.id}`)!)).toEqual({ section: s.id });
    }
  });

  it('finds the details', () => {
    const name = doc.querySelector('h1')!;
    expect(partOf(name)).toEqual({ section: 'details' });
    expect(elementsOf(doc, { section: 'details' }).some((el) => el.contains(name))).toBe(true);
    expect(partOf(doc.body)).toBeNull();
  });
});
