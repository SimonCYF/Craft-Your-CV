import type { CategoryScore, Severity } from '@/review/types';
import { cn } from '@/lib/utils';

export type Source = 'saved' | 'upload' | 'paste';
export type Tab = 'score' | 'fix' | 'scan' | 'proof';
export type Step = 1 | 2 | 3 | 4;
export const STEPS_R: { name: string; hint: string }[] = [
  { name: 'Upload resume', hint: 'Choose, upload or paste' },
  { name: 'Review', hint: 'Score, fix, recruiter scan' },
  { name: 'Job match', hint: 'Compare with an advert' },
  { name: 'Cover letter', hint: 'Draft from your resume' },
];

export const bandClass = (n: number) =>
  n >= 80 ? 'bg-ink text-paper' : n >= 60 ? 'bg-accent text-on-accent' : 'bg-paper text-ink border-ink';
export const SEVERITY: Record<Severity, { label: string; cls: string }> = {
  error: { label: 'Fix now', cls: 'bg-ink text-paper' },
  warn: { label: 'Should fix', cls: 'bg-accent text-on-accent' },
  tip: { label: 'Tip', cls: 'bg-tint text-ink border border-rule' },
};

export const Chip = ({ children, strong }: { children: React.ReactNode; strong?: boolean }) => (
  <li
    className={cn(
      'rounded-sm border px-2 py-0.5 text-[15px] font-semibold',
      strong ? 'border-ink bg-accent' : 'border-rule bg-tint',
    )}
  >
    {children}
  </li>
);

export function Block({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-sm border-2 border-ink bg-paper p-5">
      <h3 className="text-xl font-semibold">{title}</h3>
      {hint && <p className="mt-1 text-[15px] text-muted">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Text label for a score, so the band is never shown by colour alone. Same thresholds as bandClass. */
export const bandLabel = (n: number) => (n >= 80 ? 'Strong' : n >= 60 ? 'Fair' : 'Needs work');

export type JumpTo = Tab | 'match';
const JUMP: Record<CategoryScore['id'], JumpTo> = {
  content: 'fix',
  experience: 'fix',
  impact: 'fix',
  readability: 'scan',
  ats: 'proof',
  completeness: 'proof',
  skills: 'match',
};
/** Where a score fix is best made: the tab (or the job-match step) that deals with that category. */
export const jumpFor = (categories: CategoryScore[], label: string): JumpTo =>
  JUMP[categories.find((c) => c.label === label)?.id ?? 'impact'];

/** CSS-only spinner. index.css already switches animations off for prefers-reduced-motion. */
export const Spinner = () => (
  <span
    aria-hidden
    className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
  />
);
