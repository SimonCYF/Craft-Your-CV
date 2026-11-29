import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadResume, slug } from './files';
import { exampleResume } from '@/model/presets';
import { normalize, readResumeFile } from '@/model/normalize';
import { renderResume } from '@/render';
import type { Resume, TemplateId } from '@/model/types';

describe('slug', () => {
  it('makes safe file names', () => {
    expect(slug('Alex Tan CV!')).toBe('alex-tan-cv');
    expect(slug('???')).toBe('resume');
  });
  // BUG (src/lib/files.ts:4): NFKD leaves combining marks, which then become hyphens ("zoe-mu-ller").
  it('strips accents without splitting the word', () => {
    expect(slug('Zoë Müller')).toBe('zoe-muller');
  });
});

describe('export / import round trip', () => {
  const rich = (template: TemplateId): Resume => {
    const r = exampleResume(template);
    r.profile.summary = 'Quotes "x", <b>tags</b>, ampersand & </script> end';
    r.profile.phone = '+60 12 345 6789';
    r.style.colors = { main: '#14213d', accent: '#8ecbff', soft: '#e9f0f6' };
    r.style.scale = 'large';
    r.sections.push({ id: 'g1', type: 'gallery', title: 'Gallery', note: '', items: [{ image: 'data:image/png;base64,AAAA', caption: 'Pic' }] });
    return normalize(r);
  };

  for (const template of ['bold', 'classic', 'sidebar'] as TemplateId[]) {
    it(`re-imports the ${template} export as an equal resume`, async () => {
      const r = rich(template);
      const html = renderResume(r);
      const back = await readResumeFile(new File([html], 'cv.html', { type: 'text/html' }));
      expect(back).toEqual(r);
    });
  }

  it('downloadResume hands the same html to a download link', async () => {
    const r = rich('classic');
    let blob: Blob | undefined;
    const create = vi.fn((b: Blob) => { blob = b; return 'blob:fake'; });
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    downloadResume(r, 'My CV');
    expect(click).toHaveBeenCalled();
    expect(await readResumeFile(new File([await blob!.text()], 'my-cv.html'))).toEqual(r);
  });

  afterEach(() => vi.restoreAllMocks());
});
