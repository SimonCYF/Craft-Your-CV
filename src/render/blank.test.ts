import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './index';
import { blankResume, exampleResume } from '@/model/presets';

describe('blank resume rendering', () => {
  for (const tp of TEMPLATES) {
    it(`${tp.id}: no empty section headings or blank bullets`, () => {
      const html = tp.render(blankResume(tp.id), { still: true });
      const body = html.slice(html.indexOf('<body'), html.indexOf('<script type="application/json"'));
      for (const title of ['About', 'Experience', 'Skills', 'Education']) expect(body).not.toContain(`>${title}<`);
      expect(body).not.toContain('<li></li>');
    });
    it(`${tp.id}: still shows every section once it has content`, () => {
      const html = tp.render(exampleResume(tp.id), { still: true });
      for (const title of ['About', 'Experience', 'Education']) expect(html).toContain(title);
    });
  }
});
