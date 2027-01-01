import { TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Translate } from '@/i18n';
import { bandLabel, Chip, Block, ScoreRing } from './shared';
import type { MatchReport } from '@/review/types';

export function MatchTab({
  t,
  match,
  hasAd,
  onEdit,
}: {
  t: Translate;
  match: MatchReport | null;
  hasAd: boolean;
  onEdit?: (sectionId?: string, index?: number) => void;
}) {
  if (!match) {
    return (
      <div className="card border-dashed border-field p-6 sm:p-8">
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{t('Compare with a job advert')}</h2>
        <p className="mt-2 max-w-[58ch] text-muted">
          {hasAd
            ? t('That advert is too short to analyse. Paste the full text.')
            : t(
                'Paste a job advert above and this page will show the skills and keywords you are missing, the experience to highlight, qualifications you have but did not mention, and gaps for the role.',
              )}
        </p>
      </div>
    );
  }
  const none = <p className="text-[15px] text-muted">{t('Nothing to report here.')}</p>;
  const statusText = {
    evidence: 'Shown in your experience',
    mentioned: 'Mentioned. Add an example if you have one.',
    confirm: 'Related skill found. Confirm before adding.',
    missing: 'No matching evidence found',
  };
  return (
    <div className="grid gap-4">
      <div className="card p-4 sm:p-5">
        <div className="flex items-center gap-4 sm:gap-5">
          <ScoreRing value={match.percent}>{match.percent}%</ScoreRing>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold tracking-tight wrap-anywhere sm:text-2xl">
              {match.title
                ? t('Match for “{title}”', { title: match.title })
                : t('Match with this job')}
            </h2>
            <span className="mt-1 inline-block rounded-full border border-field px-2.5 text-sm font-semibold">
              {t(bandLabel(match.percent))}
            </span>
            <p className="mt-1 text-muted">
              {t(
                '{a}% of the required skills and keywords are on your resume. {n} terms already match.',
                { a: match.requiredPercent, n: match.matched.length },
              )}
            </p>
          </div>
        </div>
        {match.matched.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer py-3 text-[15px] font-bold">
              {t('Already matching')} ({match.matched.length})
            </summary>
            <ul className="mt-2 flex flex-wrap gap-2">
              {match.matched.map((m) => (
                <Chip key={m.term}>{m.term}</Chip>
              ))}
            </ul>
          </details>
        )}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
        <div className="grid min-w-0 content-start gap-4">
          <Block
            title={t('Recommended changes for this job')}
            hint={t('Concrete edits, most useful first. Only add what is true.')}
          >
            <ol className="grid list-decimal gap-2 pl-5 text-[15px]">
              {recommend(match).map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ol>
          </Block>
          {match.evidence.length > 0 && (
            <Block title={t('Evidence for this role')} hint={t('Start with these skills and keywords from the advert.')}>
              <ul className="grid gap-3">
                {match.evidence.map((item) => (
                  <li key={item.term} className="border-l-2 border-rule pl-3">
                    <p className="font-bold">{item.term} <span className="text-sm font-normal text-muted">· {t(item.required ? 'Required' : 'Preferred')}</span></p>
                    <p className="text-sm text-muted">{t(statusText[item.status])}</p>
                    {item.text && <blockquote className="mt-1 rounded-md bg-tint px-3 py-2 text-[15px]">{item.text}</blockquote>}
                    {item.where && <p className="text-sm text-muted">{item.where}</p>}
                    {onEdit && item.sectionId && <button type="button" className="min-h-11 text-[15px] font-semibold underline underline-offset-2" onClick={() => onEdit(item.sectionId, item.index)}>{t('Edit this entry')}</button>}
                  </li>
                ))}
              </ul>
              {onEdit && match.evidence.some((item) => !item.sectionId) && (
                <button type="button" className="min-h-11 text-[15px] font-semibold underline underline-offset-2" onClick={() => onEdit()}>{t('Edit resume')}</button>
              )}
            </Block>
          )}
          <Block
            title={t('Relevant experience to highlight')}
            hint={t('Move these to the top of their role and make them more specific.')}
          >
            {match.highlight.length ? (
              <ul className="grid gap-3">
                {match.highlight.map((h, i) => (
                  <li key={i} className="rounded-md bg-tint px-3 py-2 text-[15px]">
                    <p>“{h.text}”</p>
                    <p className="text-sm text-muted">{h.where}</p>
                    <ul className="mt-1 flex flex-wrap gap-1.5 [&>li]:bg-paper">
                      {h.terms.map((x) => (
                        <Chip key={x}>{x}</Chip>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[15px] text-muted">
                {t(
                  'No bullet uses the advert’s language yet. Rewrite your strongest bullets with these terms where true.',
                )}
              </p>
            )}
          </Block>
          <Block
            title={t('You have this, but did not say so')}
            hint={t('Qualifications and skills the resume implies without naming them.')}
          >
            {match.unmentioned.length ? (
              <ul className="grid gap-3">
                {match.unmentioned.map((u) => (
                  <li key={u.term} className="text-[15px]">
                    <p className="font-bold">{u.term}</p>
                    <p>{u.why}</p>
                    <p className="text-muted">
                      <span className="font-bold">{t('Fix')}:</span> {u.fix}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              none
            )}
          </Block>
          <Block
            title={`${t('Potential gaps')} (${match.gaps.length})`}
            hint={t('Where a recruiter may see a mismatch with the role.')}
          >
            {match.gaps.length ? (
              <ul className="grid gap-3">
                {match.gaps.map((g, i) => (
                  <li key={i} className="flex gap-2 text-[15px]">
                    <TriangleAlert
                      className={cn(
                        'mt-0.5 size-4 shrink-0',
                        g.severity === 'warn' ? 'text-bad' : 'text-muted',
                      )}
                      aria-hidden
                    />
                    <div>
                      <p className="font-bold">{g.title}</p>
                      <p>{g.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              none
            )}
          </Block>
        </div>
        <div className="grid min-w-0 content-start gap-4">
          <Block
            title={`${t('Missing technical skills')} (${match.missingTechnical.length})`}
            hint={t('Highlighted ones are listed as required. Add only what you genuinely have.')}
          >
            {match.missingTechnical.length ? (
              <ul className="flex flex-wrap gap-2">
                {match.missingTechnical.map((m) => (
                  <Chip key={m.term} strong={m.required}>
                    {m.term}
                    {m.required ? ` · ${t('required')}` : ''}
                  </Chip>
                ))}
              </ul>
            ) : (
              none
            )}
          </Block>
          <Block
            title={`${t('Missing industry keywords')} (${match.missingKeywords.length})`}
            hint={t('Words the advert repeats. ATS software and recruiters scan for them.')}
          >
            {match.missingKeywords.length ? (
              <ul className="flex flex-wrap gap-2">
                {match.missingKeywords.map((m) => (
                  <Chip key={m.term} strong={m.required}>
                    {m.term}
                  </Chip>
                ))}
              </ul>
            ) : (
              none
            )}
          </Block>
          <details className="card px-4 py-2 sm:px-5">
            <summary className="cursor-pointer py-2 text-lg font-semibold">
              {t('How this match score is calculated')}
            </summary>
            <ol className="mt-3 grid list-decimal gap-1.5 pl-5 text-[15px]">
              <li>
                {t(
                  'The advert is read for skills, tools and keywords. Terms in its requirements or “must have” lines count as required.',
                )}
              </li>
              <li>
                {t(
                  'Each term is checked against your whole resume, including common aliases (for example “JS” for JavaScript).',
                )}
              </li>
              <li>
                {t(
                  'Required terms weigh 1 point and preferred terms 0.5. Soft skills such as “teamwork” weigh half of that.',
                )}
              </li>
              <li>
                {t(
                  'Match % = points matched ÷ points on offer. The required-only figure uses just the required terms.',
                )}
              </li>
              <li>
                {t(
                  'This is keyword evidence, not a hiring decision. It shows what an ATS filter is likely to see.',
                )}
              </li>
            </ol>
          </details>
        </div>
      </div>
    </div>
  );
}

/** Turns a match report into a short list of concrete edits. */
function recommend(m: MatchReport): string[] {
  const out: string[] = [];
  if (m.title) out.push(`Set your job title or headline to match the role: “${m.title}”.`);
  const req = m.missingTechnical.filter((x) => x.required).slice(0, 4);
  if (req.length)
    out.push(
      `Add ${req.map((x) => `“${x.term}”`).join(', ')} to Skills, and show each in a bullet under your most relevant role, if you genuinely have them.`,
    );
  m.unmentioned.slice(0, 2).forEach((u) => out.push(u.fix));
  if (m.highlight[0])
    out.push(
      `Move “${m.highlight[0].text.slice(0, 90)}${m.highlight[0].text.length > 90 ? '…' : ''}” to the top of its role. It already matches ${m.highlight[0].terms.slice(0, 3).join(', ')}.`,
    );
  const kw = m.missingKeywords.filter((x) => x.required).slice(0, 4);
  if (kw.length)
    out.push(
      `Work the advert’s own words into your summary: ${kw.map((x) => `“${x.term}”`).join(', ')}.`,
    );
  m.gaps
    .filter((g) => g.severity === 'warn')
    .slice(0, 2)
    .forEach((g) => out.push(`${g.title}. ${g.detail.split('. ')[0]}.`));
  return out.length
    ? out.slice(0, 7)
    : [
        'Your resume already covers the advert’s main terms. Polish the wording in your strongest bullets.',
      ];
}

/* ── Fix my lines ── */
