import type { Resume } from '@/model/types';

/** One suggestion for what to fill in next. `message` and `action` are English keys for t(); `params` fills {placeholders}. */
export interface NextStep { id: string; message: string; action: string; target: 'details' | 'sections'; params?: Record<string, string> }

/** The single most useful thing still missing from a resume, or null when the basics are there. Simple rules only; the Review page does the deep checks. */
export function nextStep(r: Resume): NextStep | null {
  const p = r.profile;
  if (!p.fullName.trim() || (!p.email.trim() && !p.phone.trim())) {
    return { id: 'contact', message: 'Add your name and a way to reach you (email or phone).', action: 'Open your details', target: 'details' };
  }
  const hasSummary = !!p.summary.trim() || r.sections.some((s) => s.type === 'text' && s.body.trim());
  if (!hasSummary) {
    return { id: 'summary', message: 'Write two or three sentences about you. Recruiters read them first.', action: 'Open your details', target: 'details' };
  }
  for (const s of r.sections) {
    if (s.type !== 'timeline') continue;
    const bare = s.items.find((i) => (i.title.trim() || i.org.trim()) && !i.bullets.some((b) => b.trim()) && !i.body.trim() && !i.points.length);
    if (bare) {
      return { id: 'bullets', message: 'Add bullet points to “{name}”: what you did and what came of it.', params: { name: [bare.title, bare.org].filter((x) => x.trim()).join(', ') }, action: 'Open sections', target: 'sections' };
    }
  }
  const hasSkills = r.sections.some((s) => s.type === 'tags' && s.groups.some((g) => g.items.length));
  if (!hasSkills) return { id: 'skills', message: 'List your skills so a reader can match you to the job.', action: 'Open sections', target: 'sections' };
  return null;
}
