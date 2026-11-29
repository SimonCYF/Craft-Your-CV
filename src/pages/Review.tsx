import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, PencilLine, Save, Undo2, X } from 'lucide-react';
import type { Resume, StoredResume } from '@/model/types';
import { Tabs } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { useToast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { LanguageSelect, useT } from '@/i18n';
import { loadResumeFile, loadResumeText, readErrorText, type Loaded } from '@/review/extract';
import { scoreResume } from '@/review/score';
import { matchJob } from '@/review/jobmatch';
import { proofread } from '@/review/proofread';
import { generateCoverLetter } from '@/review/coverLetter';
import { suggest, replaceLine } from '@/review/suggest';
import { recruiterScan } from '@/review/recruiter';
import { aiAvailable, aiRewrite } from '@/review/ai';
import { slug } from '@/lib/files';
import { type Suggestion } from '@/review/types';
import { STEPS_R, type JumpTo, type Source, type Step, type Tab } from './review/shared';
import { ScoreTab } from './review/ScoreTab';
import { FixTab } from './review/FixTab';
import { ScanTab } from './review/ScanTab';
import { ProofTab } from './review/ProofTab';
import { MatchTab } from './review/MatchTab';
import { LetterTab } from './review/LetterTab';
import { UploadStep } from './review/UploadStep';

interface Props {
  list: StoredResume[];
  initialId: string | null;
  onBack: () => void;
  onCreate: (resume: Resume, name: string, open?: boolean) => string;
  onUpdate: (id: string, patch: Partial<Pick<StoredResume, 'resume' | 'jobAdvert'>>) => void;
  onEdit?: (id: string, sectionId?: string, entryIndex?: number) => void;
}

export default function Review({ list, initialId, onBack, onCreate, onUpdate, onEdit }: Props) {
  const t = useT();
  const say = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Source>(initialId || list.length ? 'saved' : 'upload');
  const [savedId, setSavedId] = useState<string>(
    initialId && list.some((r) => r.id === initialId) ? initialId : (list[0]?.id ?? ''),
  );
  const [file, setFile] = useState<{ name: string; loaded: Loaded } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pasted, setPasted] = useState('');
  const initialResume = list.find((r) => r.id === initialId);
  const [ad, setAd] = useState(initialResume?.jobAdvert ?? '');
  const [tab, setTab] = useState<Tab>('score');
  const [step, setStep] = useState<Step>(initialResume?.jobAdvert ? 3 : initialResume ? 2 : 1);
  const [company, setCompany] = useState<string | null>(null); // null = use the name found in the advert
  const [manager, setManager] = useState('');
  const [edited, setEdited] = useState<string | null>(null); // the person's own edits to the letter
  const [applied, setApplied] = useState<{ from: string; to: string }[]>([]); // corrections the person accepted
  const [rejected, setRejected] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [aiText, setAiText] = useState<Record<string, string>>({});
  const [aiBusy, setAiBusy] = useState(false);
  const [aiFailed, setAiFailed] = useState(false); // the last AI rewrite request failed
  const [readError, setReadError] = useState<string | null>(null);
  const lastFile = useRef<File | undefined>(undefined);

  const deferredPaste = useDeferredValue(pasted);
  const deferredAd = useDeferredValue(ad);

  const subject = useMemo<{
    resume: Resume;
    name: string;
    from: Source;
    how: 'exact' | 'parsed';
  } | null>(() => {
    if (source === 'saved') {
      const r = list.find((x) => x.id === savedId);
      return r ? { resume: r.resume, name: r.name, from: 'saved', how: 'exact' } : null;
    }
    if (source === 'upload')
      return file
        ? { resume: file.loaded.resume, name: file.name, from: 'upload', how: file.loaded.how }
        : null;
    return deferredPaste.trim().length > 40
      ? { resume: loadResumeText(deferredPaste).resume, name: '', from: 'paste', how: 'parsed' }
      : null;
  }, [source, list, savedId, file, deferredPaste]);

  /* The resume under review, with every accepted correction applied. Scores update as lines are accepted. */
  const [seenResume, setSeenResume] = useState(subject?.resume);
  if (seenResume !== subject?.resume) {
    setSeenResume(subject?.resume);
    setApplied([]);
    setRejected([]);
    setDrafts({});
    setAiText({});
    setAiFailed(false);
  }
  const work = useMemo(
    () => (subject ? applied.reduce((r, a) => replaceLine(r, a.from, a.to), subject.resume) : null),
    [subject, applied],
  );

  const match = useMemo(() => (work ? matchJob(work, deferredAd) : null), [work, deferredAd]);
  const score = useMemo(() => (work ? scoreResume(work, match ?? undefined) : null), [work, match]);
  const before = useMemo(
    () =>
      subject && applied.length ? scoreResume(subject.resume, match ?? undefined).overall : null,
    [subject, applied.length, match],
  );
  const issues = useMemo(() => (work ? proofread(work) : []), [work]);
  const letter = useMemo(
    () =>
      work
        ? generateCoverLetter(work, deferredAd, match, { company: company ?? undefined, manager })
        : null,
    [work, deferredAd, match, company, manager],
  );
  const suggestions = useMemo(
    () => (work ? suggest(work).filter((x) => !rejected.includes(x.id)) : []),
    [work, rejected],
  );
  const scan = useMemo(() => (work ? recruiterScan(work, match) : null), [work, match]);

  const apply = (from: string, to: string) => {
    setApplied((a) => [...a, { from, to }]);
    say(t('Applied. Your score has been updated.'));
  };
  const reject = (id: string) => setRejected((r) => [...r, id]);
  async function askAi(list: Suggestion[]) {
    setAiBusy(true);
    setAiFailed(false);
    try {
      const out = await aiRewrite(
        list.map((x) => ({ text: x.original, role: x.where, issues: x.issues })),
        match?.title || work?.profile.title || '',
      );
      setAiText((m) => ({
        ...m,
        ...Object.fromEntries(list.map((x, i) => [x.id, out[i]]).filter(([, v]) => v)),
      }));
    } catch (err) {
      setAiFailed(true);
      say(
        t(
          err instanceof Error && err.message === 'busy'
            ? 'The AI is busy. Try again in a minute.'
            : 'The AI could not be reached. The local suggestions still work.',
        ),
      );
    } finally {
      setAiBusy(false);
    }
  }
  function saveChanges() {
    if (!subject || !work) return;
    if (subject.from === 'saved') {
      onUpdate(savedId, { resume: work });
      say(t('Saved to “My resumes”.'));
    } else {
      onCreate(work, subject.name || work.profile.fullName || t('Imported resume'), false);
      say(t('Added to “My resumes”.'));
    }
  }

  function saveAdvert(text: string) {
    const saved = source === 'saved' && list.find((r) => r.id === savedId);
    const jobAdvert = text.trim();
    if (saved && saved.masterId && (saved.jobAdvert ?? '') !== jobAdvert) onUpdate(savedId, { jobAdvert });
  }

  async function pick(f: File | undefined) {
    if (!f) return;
    lastFile.current = f;
    setReadError(null);
    setBusy(true);
    try {
      const loaded = await loadResumeFile(f);
      setFile({ name: f.name.replace(/\.[a-z0-9]+$/i, ''), loaded });
      if (loaded.how === 'parsed' && aiAvailable && !loaded.ai)
        say(t('Check the result carefully.'));
    } catch (err) {
      setReadError(t(readErrorText(err)));
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  /* How an uploaded or pasted resume was read: 'fallback' = the AI reader is configured but did not answer. */
  const readWith: 'ai' | 'fallback' | 'rules' =
    subject?.from === 'upload' && file?.loaded.ai
      ? 'ai'
      : subject?.from === 'upload' && aiAvailable
        ? 'fallback'
        : 'rules';

  const jump = (to: JumpTo) => {
    if (to === 'match') setStep(3);
    else setTab(to);
  };

  const counts = {
    error: issues.filter((i) => i.severity === 'error').length,
    warn: issues.filter((i) => i.severity === 'warn').length,
    tip: issues.filter((i) => i.severity === 'tip').length,
  };

  return (
    <div className="min-h-screen bg-tint">
      <header className="on-ink flex flex-wrap items-center gap-3 bg-ink px-3 py-2 text-paper sm:px-5">
        <Button
          variant="ghost"
          size="sm"
          className="text-paper hover:bg-ink-hover"
          onClick={onBack}
        >
          <ArrowLeft />
          {t('Home')}
        </Button>
        <h1 className="flex-1 text-lg font-semibold">
          <span className="text-accent">CV</span> {t('Review a resume')}
        </h1>
        <LanguageSelect className="min-h-10 pointer-coarse:min-h-11 rounded-sm border border-ink-hover bg-ink-hover px-2 text-sm font-semibold text-paper" />
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <nav aria-label={t('Breadcrumb')} className="mb-4 text-[15px]">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <button
                type="button"
                className="font-semibold underline-offset-2 hover:underline"
                onClick={onBack}
              >
                {t('Home')}
              </button>
            </li>
            <li aria-hidden>
              <ChevronRight className="size-4 text-muted" />
            </li>
            <li className="font-bold" aria-current="page">
              {t('Review a resume')}
            </li>
          </ol>
        </nav>

        <ol className="grid gap-2 sm:grid-cols-4" aria-label={t('Steps')}>
          {STEPS_R.map((st, i) => {
            const n = (i + 1) as Step;
            const locked = n > 1 && !subject;
            const on = step === n;
            return (
              <li key={n}>
                <button
                  type="button"
                  disabled={locked}
                  aria-current={on ? 'step' : undefined}
                  onClick={() => setStep(n)}
                  className={cn(
                    'flex min-h-14 w-full items-center gap-3 rounded-sm border-2 px-3 text-left',
                    on ? 'border-ink bg-ink text-paper' : 'border-ink bg-paper hover:bg-tint',
                    locked && 'cursor-not-allowed border-rule text-muted hover:bg-paper',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-8 shrink-0 place-items-center rounded-sm font-bold',
                      on ? 'bg-accent text-on-accent' : 'bg-tint',
                    )}
                  >
                    {n}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold">{t(st.name)}</span>
                    <span
                      className={cn(
                        'hidden truncate text-sm sm:block',
                        on ? 'text-on-ink-muted' : 'text-muted',
                      )}
                    >
                      {t(st.hint)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        {applied.length > 0 && subject && score && step > 1 && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-sm border-2 border-ink bg-accent p-3 text-[15px] font-semibold">
            <p className="min-w-60 flex-1">
              {t('{n} correction(s) applied', { n: applied.length })}
              {before !== null && (
                <>
                  {' '}
                  · {t('Score')} {before} → <span className="font-extrabold">{score.overall}</span>
                </>
              )}
            </p>
            <Button size="sm" onClick={() => setApplied((a) => a.slice(0, -1))}>
              <Undo2 />
              {t('Undo last')}
            </Button>
            <Button size="sm" variant="primary" onClick={saveChanges}>
              <Save />
              {subject.from === 'saved' ? t('Save to my resume') : t('Save as a new resume')}
            </Button>
          </div>
        )}

        <main className="mt-5">
          {step === 1 && (
            <UploadStep
              t={t}
              list={list}
              source={source}
              onSource={setSource}
              savedId={savedId}
              onSavedId={(id) => {
                setSavedId(id);
                setAd(list.find((r) => r.id === id)?.jobAdvert ?? '');
              }}
              fileInput={fileInput}
              fileName={file?.name ?? null}
              busy={busy}
              error={readError}
              onPick={pick}
              onRetry={() => pick(lastFile.current)}
              pasted={pasted}
              onPasted={setPasted}
              canContinue={!!subject}
              onContinue={() => setStep(2)}
            />
          )}

          {step > 1 && subject && score && work && (
            <>
              {subject.how === 'parsed' && (
                <div className="mb-4 flex flex-wrap items-center gap-3 rounded-sm border-2 border-ink bg-sand p-3 text-[15px]">
                  <div className="min-w-60 flex-1">
                    <p>
                      {t(
                        readWith === 'ai'
                          ? 'This resume was read by AI. Open it in the editor to check that every detail landed in the right place.'
                          : 'This resume was read from plain text, so a few details may have landed in the wrong place. Open it in the editor to check it and fix the issues below.',
                      )}
                    </p>
                    <p className="mt-1 text-sm font-semibold" data-testid="read-note">
                      {t(
                        readWith === 'ai'
                          ? 'Read with AI'
                          : readWith === 'fallback'
                            ? 'AI was on but could not read this file. Read with the built-in reader instead.'
                            : 'Read with the built-in reader',
                      )}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      onCreate(
                        work,
                        subject.name || work.profile.fullName || t('Imported resume'),
                        true,
                      );
                      say(t('Added to “My resumes”.'));
                    }}
                  >
                    <PencilLine />
                    {t('Open in editor')}
                  </Button>
                </div>
              )}

              {step === 2 && (
                <>
                  <p className="mb-3 max-w-[70ch] text-muted">
                    {t(
                      'See how your resume scores, fix the weak lines, and check how a recruiter would scan it.',
                    )}
                  </p>
                  <Tabs
                    label={t('Review results')}
                    value={tab}
                    onChange={setTab}
                    items={[
                      { id: 'score', label: t('Score') },
                      { id: 'fix', label: t('Fix my lines'), badge: suggestions.length ? String(suggestions.length) : '✓' },
                      { id: 'scan', label: t('Recruiter scan') },
                      { id: 'proof', label: t('Proofread'), badge: issues.length ? String(issues.length) : '✓' },
                    ]}
                  />
                  <div className="mt-5" role="tabpanel">
                    {tab === 'score' && (
                      <ScoreTab
                        t={t}
                        overall={score.overall}
                        categories={score.categories}
                        priorities={score.priorities}
                        hasAd={!!match}
                        onJump={jump}
                      />
                    )}
                    {tab === 'fix' && (
                      <FixTab
                        t={t}
                        items={suggestions}
                        drafts={drafts}
                        onDraft={(id, v) => setDrafts((d) => ({ ...d, [id]: v }))}
                        aiText={aiText}
                        aiBusy={aiBusy}
                        aiFailed={aiFailed}
                        onAi={askAi}
                        onApply={apply}
                        onReject={reject}
                      />
                    )}
                    {tab === 'scan' && scan && <ScanTab t={t} scan={scan} />}
                    {tab === 'proof' && <ProofTab t={t} issues={issues} counts={counts} />}
                  </div>
                  <div className="mt-6 flex flex-wrap justify-between gap-2">
                    <Button onClick={() => setStep(1)}>
                      <ArrowLeft />
                      {t('Change resume')}
                    </Button>
                    <Button variant="primary" onClick={() => setStep(3)}>
                      {t('Next: match to a job')}
                      <ChevronRight />
                    </Button>
                  </div>
                </>
              )}

              {step === 3 && (
                <div className="grid gap-4">
                  <details open={!initialResume?.jobAdvert} className="rounded-sm border-2 border-ink bg-paper p-5">
                    <summary className="cursor-pointer text-lg font-semibold">
                      {t(ad.trim() ? 'Job advert' : 'Paste the job advert')}
                    </summary>
                    <label htmlFor="ad-box" className="mt-1 block text-[15px] text-muted">
                      {t('Paste the whole advert to see how well your resume fits it.')}
                    </label>
                    <textarea
                      id="ad-box"
                      value={ad}
                      onChange={(e) => setAd(e.target.value)}
                      onBlur={(e) => saveAdvert(e.target.value)}
                      maxLength={20000}
                      rows={8}
                      placeholder={t('Job title, requirements, responsibilities…')}
                      className="mt-2 w-full rounded-sm border-2 border-ink bg-paper p-2 text-[15px]"
                    />
                    {ad && (
                      <Button size="sm" variant="ghost" className="mt-1" onClick={() => { setAd(''); saveAdvert(''); }}>
                        <X />
                        {t('Clear')}
                      </Button>
                    )}
                  </details>
                  <MatchTab t={t} match={match} hasAd={ad.trim().length > 0}
                    onEdit={subject.from === 'saved' && !applied.length && onEdit ? (sectionId, index) => onEdit(savedId, sectionId, index) : undefined} />
                  <div className="flex flex-wrap justify-between gap-2">
                    <Button onClick={() => setStep(2)}>
                      <ArrowLeft />
                      {t('Back to review')}
                    </Button>
                    <Button variant="primary" onClick={() => setStep(4)}>
                      {t('Next: cover letter')}
                      <ChevronRight />
                    </Button>
                  </div>
                </div>
              )}

              {step === 4 && letter && (
                <div className="grid gap-4">
                  <LetterTab
                    t={t}
                    letter={letter}
                    hasAd={ad.trim().length > 0}
                    company={company ?? letter.company}
                    onCompany={setCompany}
                    manager={manager}
                    onManager={setManager}
                    text={edited ?? letter.text}
                    edited={edited !== null}
                    onEdit={setEdited}
                    fileName={slug(work.profile.fullName || 'cover') + '-cover-letter.txt'}
                    say={say}
                  />
                  <div className="flex flex-wrap justify-between gap-2">
                    <Button onClick={() => setStep(3)}>
                      <ArrowLeft />
                      {t('Back to job match')}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
