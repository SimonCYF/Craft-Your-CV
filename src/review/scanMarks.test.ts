import { describe, expect, it } from 'vitest';
import { demoResume } from '../model/presets';
import { renderResume, TEMPLATES } from '../render';
import type { Resume } from '../model/types';
import { recruiterScan } from './recruiter';
import { markScan } from './scanMarks';

function run(resume: Resume, scan = recruiterScan(resume)) {
  const doc = new DOMParser().parseFromString(markScan(renderResume(resume, { preview: true, still: true }), scan, resume), 'text/html');
  const marks = [...doc.querySelectorAll('mark.scan')].map((m) => ({
    text: m.textContent!, at: parseFloat((m as HTMLElement).style.getPropertyValue('--at')), el: m,
  }));
  return { doc, marks };
}

describe('markScan', () => {
  it('marks in reading order, starting each stop after the ones before it', () => {
    const resume = demoResume(), scan = recruiterScan(resume);
    const { marks } = run(resume, scan);
    const timed = [...marks].sort((a, b) => a.at - b.at);
    expect(timed.map((m) => m.text)).toEqual(scan.stops.flatMap((s) => s.find));
    let start = 0, i = 0;
    for (const stop of scan.stops) {
      expect(timed[i].at).toBeCloseTo(start, 2);
      i += stop.find.length;
      start += stop.seconds;
    }
  });

  it('keeps markup in CV text inert', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const resume = demoResume();
    resume.profile.fullName = evil;
    resume.profile.summary = evil;
    const { doc, marks } = run(resume);
    expect(doc.querySelector('img')).toBeNull();
    expect(marks.some((m) => m.text === evil)).toBe(true);
  });

  it('marks a skill in Skills even when a job names it too', () => {
    const resume = demoResume();
    const skill = recruiterScan(resume).stops.find((s) => s.area === 'Skills')!.find[0];
    const job = resume.sections[0];
    if (job.type === 'timeline') job.items[0].bullets = [`Moved billing to ${skill}`, 'Cut costs by 10%'];
    const { marks } = run(resume);
    const hit = marks.find((m) => m.text === skill)!;
    const skills = resume.sections.find((s) => s.type === 'tags')!;
    expect(hit.el.closest('section')!.querySelector('h2')!.id).toBe(`h-${skills.id}`);
  });

  it('skips text that is not on the page', () => {
    const resume = demoResume(), scan = recruiterScan(resume);
    scan.stops[0].find = ['Nobody (here) +++'];
    expect(() => run(resume, scan)).not.toThrow();
  });

  it.each(TEMPLATES.map((t) => t.id))('finds the path in the %s template', (template) => {
    const resume = demoResume();
    resume.style.template = template;
    const text = run(resume).marks.map((m) => m.text).join(' ');
    for (const part of ['Alex', 'Tan', 'Software Engineer', 'Example Sdn Bhd', 'Sample Consulting']) expect(text).toContain(part);
  });
});
