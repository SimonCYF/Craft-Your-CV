import { ArrowLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
      'max-w-full rounded-full border px-3 py-0.5 text-[15px] font-semibold wrap-anywhere',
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
    <section className="card p-4 sm:p-5">
      <h3 className="text-lg font-semibold">{title}</h3>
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

/** Round gauge for a 0–100 value. The number inside is the accessible text; the ring is decoration. */
export const ScoreRing = ({ value, children }: { value: number; children: React.ReactNode }) => (
  <div className="relative grid size-20 shrink-0 place-items-center sm:size-24">
    <svg aria-hidden viewBox="0 0 36 36" fill="none" strokeWidth="3" className="absolute inset-0 size-full -rotate-90">
      <circle cx="18" cy="18" r="16" className="stroke-rule" />
      {value > 0 && (
        <circle cx="18" cy="18" r="16" className="stroke-ink" pathLength="100" strokeDasharray={`${value} 100`} strokeLinecap="round" />
      )}
    </svg>
    <p className="text-2xl font-extrabold sm:text-3xl">{children}</p>
  </div>
);

/** Back / Next at the end of a step: a bar stuck to the bottom of the screen below lg, inline from lg.
    Its parent must not be a grid, or sticky has no room to move. */
export function StepNav({
  back,
  next,
}: {
  back?: { label: string; onClick: () => void };
  next?: { label: string; onClick: () => void; disabled?: boolean };
}) {
  return (
    <div className="pb-safe sticky bottom-0 z-10 mt-auto -mx-4 flex gap-2 border-t border-rule bg-paper px-4 pt-2 sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:mt-0 lg:justify-between lg:border-0 lg:bg-transparent lg:p-0">
      {back && (
        <Button onClick={back.onClick} className={next ? 'max-sm:w-11 max-sm:shrink-0 max-sm:px-0' : undefined}>
          <ArrowLeft />
          <span className={next ? 'max-sm:sr-only' : undefined}>{back.label}</span>
        </Button>
      )}
      {next && (
        <Button
          variant="primary"
          className="min-w-0 flex-1 whitespace-normal py-1 text-center lg:ml-auto lg:flex-none"
          disabled={next.disabled}
          onClick={next.onClick}
        >
          {next.label}
          <ChevronRight />
        </Button>
      )}
    </div>
  );
}

/** CSS-only spinner. index.css already switches animations off for prefers-reduced-motion. */
export const Spinner = () => (
  <span
    aria-hidden
    className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
  />
);
