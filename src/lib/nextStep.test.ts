import { describe, expect, it } from 'vitest';
import { nextStep } from './nextStep';
import { blankEntry, blankSection } from '@/model/normalize';
import { exampleResume } from '@/model/presets';
import type { Resume } from '@/model/types';

const full = (): Resume => exampleResume('classic');

describe('nextStep', () => {
  it('has nothing to say about a complete resume', () => {
    expect(nextStep(full())?.id).not.toBe('contact');
  });
  it('asks for contact details first', () => {
    const r = full();
    r.profile.email = ''; r.profile.phone = '';
    expect(nextStep(r)?.id).toBe('contact');
  });
  it('asks for a summary', () => {
    const r = full();
    r.profile.summary = '';
    r.sections = r.sections.filter((s) => s.type !== 'text');
    expect(nextStep(r)?.id).toBe('summary');
  });
  it('finds an entry with no bullets and names it', () => {
    const r = full();
    r.profile.summary = 'About me.';
    const s = blankSection('timeline', 'Experience');
    if (s.type === 'timeline') s.items.push({ ...blankEntry(), title: 'Barista', org: 'Cafe' });
    r.sections = [s];
    const n = nextStep(r);
    expect(n).toMatchObject({ id: 'bullets', target: 'sections', params: { name: 'Barista, Cafe' } });
  });
  it('does not ask for bullets on a degree', () => {
    const r = full();
    r.profile.summary = 'About me.';
    const s = blankSection('timeline', 'Education');
    if (s.type === 'timeline') s.items.push({ ...blankEntry(), title: 'BSc', org: 'University' });
    r.sections = [s];
    expect(nextStep(r)?.id).toBe('skills');
  });
  it('asks for skills when no skills group has items', () => {
    const r = full();
    r.profile.summary = 'About me.';
    r.sections = [];
    expect(nextStep(r)?.id).toBe('skills');
  });
  it('returns null when everything is in place', () => {
    const r = full();
    r.profile.summary = 'About me.';
    const tags = blankSection('tags', 'Skills');
    if (tags.type === 'tags') tags.groups.push({ name: 'Core', items: ['SQL'] });
    r.sections = [tags];
    expect(nextStep(r)).toBeNull();
  });
});
