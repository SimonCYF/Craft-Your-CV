import { describe, expect, it } from 'vitest';
import { DEFAULT_COLORS, NotAResumeError, blankSection, normalize, readResumeFile } from './normalize';
import { blankResume, exampleResume } from './presets';

describe('normalize', () => {
  it('preserves a valid resume unchanged', () => {
    const r = exampleResume('bold');
    expect(normalize(r)).toEqual(r);
    expect(normalize(normalize(r))).toEqual(r);
  });

  it('throws NotAResumeError for input with no resume content', () => {
    for (const bad of [null, undefined, 42, 'text', [], {}, { version: 2 }]) {
      expect(() => normalize(bad)).toThrow(NotAResumeError);
    }
  });

  it('does not crash on garbage inside a v2 shell and fills defaults', () => {
    const r = normalize({
      version: 2,
      profile: { fullName: 123, email: { a: 1 }, links: 'nope', photo: 'javascript:alert(1)' },
      style: { template: 'evil', colors: { main: 'red', accent: '#12345', soft: '#ABCDEF' }, scale: 'huge', lang: 'xx', pages: 7, fit: 0.1 },
      sections: [null, 5, 'x', { type: 'nope' }, { type: 'text', title: 9, facts: [null, { label: 'a' }] }, { type: 'levels', items: [{ name: 'EN', level: 99 }, { level: -3 }, { level: 'abc' }] }],
    });
    expect(r.profile.fullName).toBe('123');
    expect(r.profile.email).toBe('');
    expect(r.profile.links).toEqual([]);
    expect(r.profile.photo).toBe('');
    expect(r.style.template).toBe('bold');
    expect(r.style.colors).toEqual({ main: DEFAULT_COLORS.main, accent: DEFAULT_COLORS.accent, soft: '#ABCDEF' });
    expect(r.style.scale).toBe('normal');
    expect(r.style.lang).toBe('en');
    expect(r.style.pages).toBe(0);
    expect(r.style.fit).toBe(1);
    expect(r.sections).toHaveLength(2);
    const text = r.sections[0];
    expect(text.type === 'text' && text.facts).toEqual([{ label: '', value: '' }, { label: 'a', value: '' }]);
    const lv = r.sections[1];
    expect(lv.type === 'levels' && lv.items.map((i) => i.level)).toEqual([5, 0, 0]);
    expect(r.sections.every((s) => s.id.length > 0)).toBe(true);
  });

  it('only keeps safe photo sources', () => {
    const photo = (p: string) => normalize({ version: 2, profile: { photo: p }, sections: [] }).profile.photo;
    expect(photo('data:image/png;base64,AAAA')).toContain('data:image/png');
    expect(photo('https://example.com/a.jpg')).toBe('https://example.com/a.jpg');
    expect(photo('data:text/html;base64,AAAA')).toBe('');
    expect(photo('javascript:alert(1)')).toBe('');
  });

  it('keeps the fit factor only when a page limit is set and in range', () => {
    const fit = (st: object) => normalize({ version: 2, profile: {}, style: st, sections: [] }).style.fit;
    expect(fit({ pages: 1, fit: 0.8 })).toBe(0.8);
    expect(fit({ pages: 0, fit: 0.8 })).toBe(1);
    expect(fit({ pages: 2, fit: 0.2 })).toBe(1);
  });

  it('migrates a v1 file into sections', () => {
    const r = normalize({
      fullName: 'Old Timer', shortTitle: 'Dev', theme: 'mint', email: 'a@b.co',
      jobs: [{ title: 'Dev', org: 'Co', when: '2020', projects: [{ title: 'P' }] }],
      skills: [{ group: 'Lang', items: ['JS', ''] }],
      education: [{ degree: 'BSc', school: 'Uni' }],
    });
    expect(r.version).toBe(2);
    expect(r.profile.fullName).toBe('Old Timer');
    expect(r.profile.title).toBe('Dev');
    expect(r.style.colors.accent).toBe('#7fe0b0');
    expect(r.sections.map((s) => s.title)).toEqual(['Experience', 'Skills', 'Education']);
    const skills = r.sections[1];
    expect(skills.type === 'tags' && skills.groups[0].items).toEqual(['JS']);
  });

  it('blankSection builds the right shape for each type', () => {
    expect(blankSection('text', 'T')).toMatchObject({ type: 'text', title: 'T', facts: [] });
    expect(blankSection('gallery', 'G')).toMatchObject({ type: 'gallery', items: [] });
    expect(blankSection('levels', 'L')).toMatchObject({ type: 'levels', items: [{ level: 0 }] });
    expect(blankResume().sections.length).toBeGreaterThan(0);
  });
});

describe('readResumeFile', () => {
  const file = (text: string) => new File([text], 'x.html');
  it('reads a JSON backup', async () => {
    const r = exampleResume();
    expect(await readResumeFile(file(JSON.stringify(r)))).toEqual(r);
  });
  it('rejects html with no data block and invalid JSON', async () => {
    await expect(readResumeFile(file('<html><body>hi</body></html>'))).rejects.toThrow(NotAResumeError);
    await expect(readResumeFile(file('<script id="resume-data">{oops</script>'))).rejects.toThrow(NotAResumeError);
    await expect(readResumeFile(file('{"x":1}'))).rejects.toThrow(NotAResumeError);
  });
});
