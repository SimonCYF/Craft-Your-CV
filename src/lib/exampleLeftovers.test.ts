import { describe, expect, it } from 'vitest';
import { findExampleLeftovers } from './exampleLeftovers';
import { blankResume, exampleResume } from '@/model/presets';

describe('findExampleLeftovers', () => {
  it('flags an untouched example resume', () => {
    const found = findExampleLeftovers(exampleResume());
    const texts = found.map((f) => f.text);
    expect(texts).toContain('Example Sdn Bhd');
    expect(texts).toContain('One to three sentences per project is enough.');
    expect(texts).toContain('Start each bullet with what you did.');
    expect(texts).toContain('you@example.com');
    expect(found.some((f) => f.where === 'Experience › Software Engineer › Customer portal')).toBe(true);
  });

  it('does not flag a blank resume', () => {
    expect(findExampleLeftovers(blankResume())).toEqual([]);
  });

  it('does not flag realistic content, even generic values the example also uses', () => {
    const r = blankResume();
    r.profile.fullName = 'Siti Rahman';
    r.profile.title = 'Software Engineer';
    r.profile.location = 'Kuala Lumpur, Malaysia';
    r.profile.email = 'siti@mail.my';
    r.profile.summary = 'Backend engineer who builds reliable billing systems for small retailers.';
    r.profile.links = [{ label: 'GitHub', url: 'https://github.com/siti' }];
    const exp = r.sections[1];
    if (exp.type === 'timeline') exp.items = [{ title: 'Software Engineer', org: 'Acme Retail', when: '2023 – Present', where: 'Kuala Lumpur', body: '', logo: '', bullets: [], points: [
      { title: 'Billing', desc: 'Rebuilt invoicing; cut month-end close from three days to one.', stack: 'Java · React · PostgreSQL', bullets: ['Led a team of four.'] }] }];
    const skills = r.sections[2];
    if (skills.type === 'tags') skills.groups = [{ name: 'Back end', items: ['Java', 'Spring Boot'] }];
    expect(findExampleLeftovers(r)).toEqual([]);
  });

  it('flags a single leftover sentence', () => {
    const r = blankResume();
    const about = r.sections[0];
    if (about.type === 'text') about.body = 'Then add two or three sentences: the problems you like, the tools you reach for, and what you are looking for next.';
    const found = findExampleLeftovers(r);
    expect(found).toHaveLength(1);
    expect(found[0].where).toBe('About › Paragraph');
  });
});
