import { describe, expect, it } from 'vitest';
import { exampleResume, blankResume } from '@/model/presets';
import { normalize } from '@/model/normalize';
import type { Resume } from '@/model/types';
import { scoreResume, WEIGHTS } from './score';
import { matchJob } from './jobmatch';
import { proofread } from './proofread';

const NOW = new Date('2026-06-01');

function resumeWith(summary: string, bullets: string[], skills: string[] = []): Resume {
  return normalize({
    version: 2,
    profile: { fullName: 'Sam Lee', title: 'Developer', headline: 'Developer', summary, email: 'sam@example.com', phone: '+60123456789', location: 'KL' },
    sections: [
      { type: 'timeline', title: 'Experience', items: [{ title: 'Developer', org: 'Acme', when: '2019 – 2025', points: [], bullets }] },
      { type: 'tags', title: 'Skills', groups: [{ name: 'Tech', items: skills }] },
    ],
  });
}

describe('scoreResume', () => {
  it('returns bounded scores for every category and weights sum to 100', () => {
    const rep = scoreResume(exampleResume(), undefined, NOW);
    expect(rep.overall).toBeGreaterThanOrEqual(0);
    expect(rep.overall).toBeLessThanOrEqual(100);
    expect(rep.categories.map((c) => c.id).sort()).toEqual(Object.keys(WEIGHTS).sort());
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
    for (const c of rep.categories) {
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(100);
      expect(c.findings.length).toBeGreaterThan(0);
    }
  });

  it('does not crash on an empty resume and scores it low', () => {
    const rep = scoreResume(blankResume(), undefined, NOW);
    expect(rep.overall).toBeLessThan(40);
    expect(rep.categories.find((c) => c.id === 'completeness')!.fixes.length).toBeGreaterThan(0);
  });

  it('credits an observable result even when the bullet has no number', () => {
    const outcome = resumeWith('', ['Created an onboarding checklist adopted by the support team']);
    const duty = resumeWith('', ['Created an onboarding checklist for the support team']);
    const impact = (r: Resume) => scoreResume(r, undefined, NOW).categories.find((c) => c.id === 'impact')!;
    expect(impact(outcome).score).toBeGreaterThan(impact(duty).score);
    expect(impact(outcome).examples).toHaveLength(0);
  });

  it('rewards a strong, quantified resume over a generic one', () => {
    const strong = resumeWith(
      'Backend developer with 6 years in fintech, building payment APIs for 2 million users on Java and PostgreSQL.',
      ['Reduced API latency by 40% across 12 services', 'Led a team of 5 engineers delivering a billing platform', 'Built a reporting pipeline processing 3 million rows daily'],
      ['Java', 'PostgreSQL', 'Docker'],
    );
    const weak = resumeWith(
      'I am a hard-working team player and results-driven self-motivated go-getter.',
      ['Responsible for various tasks', 'Responsible for many things', 'Responsible for stuff'],
    );
    const s = scoreResume(strong, undefined, NOW), w = scoreResume(weak, undefined, NOW);
    expect(s.overall).toBeGreaterThan(w.overall);
    const content = w.categories.find((c) => c.id === 'content')!;
    expect(content.findings.some((f) => !f.ok && /cliché/i.test(f.text))).toBe(true);
  });

  it('priorities are ordered by gain', () => {
    const { priorities } = scoreResume(blankResume(), undefined, NOW);
    for (let i = 1; i < priorities.length; i++) expect(priorities[i - 1].gain).toBeGreaterThanOrEqual(priorities[i].gain);
  });
});

describe('matchJob', () => {
  const ad = 'Senior Backend Engineer\nWe need 3+ years of experience with Java, Kubernetes and PostgreSQL. Must have a Bachelor degree. AWS Certified Solutions Architect preferred.';
  const resume = resumeWith('Backend developer with Java and PostgreSQL experience.', ['Built Java services backed by PostgreSQL'], ['Java', 'PostgreSQL']);

  it('returns null for an ad that is too short', () => {
    expect(matchJob(resume, 'short', NOW)).toBeNull();
    expect(matchJob(resume, '   ', NOW)).toBeNull();
  });

  it('separates matched keywords from missing ones', () => {
    const rep = matchJob(resume, ad, NOW)!;
    const matched = rep.matched.map((m) => m.term.toLowerCase());
    expect(matched).toContain('java');
    expect(matched).toContain('postgresql');
    expect(rep.missingTechnical.map((m) => m.term.toLowerCase())).toContain('kubernetes');
    expect(rep.matched.map((m) => m.term.toLowerCase())).not.toContain('kubernetes');
    expect(rep.percent).toBeGreaterThan(0);
    expect(rep.percent).toBeLessThan(100);
    expect(rep.title).toBe('Senior Backend Engineer');
  });

  it('reports gaps for seniority, degree and certification', () => {
    const rep = matchJob(resume, ad, NOW)!;
    const titles = rep.gaps.map((g) => g.title);
    expect(titles).toContain('A senior role');
    expect(titles.some((t) => /Bachelor/.test(t))).toBe(true);
    expect(titles.some((t) => /AWS Certified/.test(t))).toBe(true);
  });

  it('scores a resume that mirrors the ad higher', () => {
    const mirror = resumeWith('Senior backend engineer.', ['Ran Kubernetes clusters with Java and PostgreSQL on AWS'], ['Java', 'Kubernetes', 'PostgreSQL']);
    expect(matchJob(mirror, ad, NOW)!.percent).toBeGreaterThan(matchJob(resume, ad, NOW)!.percent);
  });
});

describe('proofread', () => {
  it('flags misspellings, missing contact details and weak phrases with valid categories', () => {
    const r = resumeWith('I recieve many awards.', ['Responsible for various tasks', 'Responsible for things']);
    r.profile.email = '';
    const issues = proofread(r, NOW);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.some((i) => i.category === 'Spelling and grammar' && /recieve/i.test(`${i.quote ?? ''}${i.message}`))).toBe(true);
    expect(issues.some((i) => i.category === 'Contact details')).toBe(true);
    for (const i of issues) expect(['error', 'warn', 'tip']).toContain(i.severity);
  });

  it('does not crash on an empty resume', () => {
    expect(() => proofread(blankResume(), NOW)).not.toThrow();
  });
});
