import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardCheck, Copy, Download, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import type { Resume, StoredResume } from '@/model/types';
import { demoResume } from '@/model/presets';
import { recruiterScan } from '@/review/recruiter';
import { TEMPLATES } from '@/render';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import Start from './Start';
import { DownloadMenu } from '@/components/DownloadMenu';
import { ScanPage } from '@/components/ScanPage';
import { TemplateThumb } from '@/components/TemplateThumb';
import { useToast } from '@/lib/toast';
import { downloadResume } from '@/lib/files';
import { COPY } from '@/copy';
import { AppShell, type View } from '@/components/AppShell';
import { useI18n, type Translate } from '@/i18n';

interface Props {
  list: StoredResume[];
  onCreate: (
    resume: Resume,
    name: string,
    open?: boolean,
    extra?: Pick<StoredResume, 'masterId' | 'target' | 'jobAdvert' | 'quickStep'>,
  ) => string;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
  onReview: (id?: string) => void;
  initialView?: View | null;
}

const when = (ms: number, tag: string) =>
  new Date(ms).toLocaleString(tag, { dateStyle: 'medium', timeStyle: 'short' });

const STEPS: { name: string; text: string; go: 'templates' | 'review' }[] = [
  {
    name: 'Craft',
    text: 'Upload your old CV or paste your details, then check each section.',
    go: 'templates',
  },
  {
    name: 'Review',
    text: 'Get a score for each part, and the exact reasons it is weak.',
    go: 'review',
  },
  {
    name: 'Improve',
    text: 'Fix the weak lines with specific rewrites and a full proofread.',
    go: 'review',
  },
  { name: 'Apply', text: 'Match it to a job advert and write the cover letter.', go: 'review' },
];
/* Widest the hero's CV page gets, and the width of a CV picture in My resumes */
const HERO_PAGE = 440;
const PICTURE = 256;
const ROLE_IDEAS = ['Software Engineer', 'Business Analyst', 'IT Support', 'Project Manager'];

export default function Home({ list: all, onCreate, onOpen, onRemove, onReview, initialView }: Props) {
  const say = useToast();
  const { t, tag } = useI18n();
  /* Deleted resumes stay in storage until the Undo toast has expired */
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const pending = useRef(new Map<string, number>());
  const remove = useRef(onRemove);
  useEffect(() => {
    remove.current = onRemove;
  });
  const list = useMemo(() => all.filter((r) => !hidden.has(r.id)), [all, hidden]);
  useEffect(() => {
    const timers = pending.current;
    return () => {
      timers.forEach((timer, id) => {
        window.clearTimeout(timer);
        remove.current(id);
      });
      timers.clear();
    };
  }, []);
  function commit(id: string) {
    const timer = pending.current.get(id);
    if (timer === undefined) return;
    window.clearTimeout(timer);
    pending.current.delete(id);
    remove.current(id);
  }
  function softDelete(r: StoredResume) {
    /* Only the newest delete can be undone, so settle any earlier one now */
    [...pending.current.keys()].forEach(commit);
    const DELAY = 8000;
    pending.current.set(
      r.id,
      window.setTimeout(() => commit(r.id), DELAY),
    );
    setHidden((h) => new Set(h).add(r.id));
    say(t('Deleted “{name}”', { name: r.name || t('Untitled resume') }), {
      duration: DELAY,
      action: {
        label: t('Undo'),
        onClick: () => {
          const timer = pending.current.get(r.id);
          if (timer === undefined) return;
          window.clearTimeout(timer);
          pending.current.delete(r.id);
          setHidden((h) => {
            const n = new Set(h);
            n.delete(r.id);
            return n;
          });
        },
      },
    });
  }
  const [view, setView] = useState<View>(initialView ?? (list.length ? 'mine' : 'overview'));
  const demo = useMemo(() => demoResume(), []);
  const scan = useMemo(() => recruiterScan(demo), [demo]);
  /* ScanPage takes pixels, so follow the room its column has */
  const [pageWidth, setPageWidth] = useState(HERO_PAGE);
  const measure = useCallback((el: HTMLDivElement | null) => {
    if (!el || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(([e]) => setPageWidth(Math.min(HERO_PAGE, Math.floor(e.contentRect.width))));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  /* Tailored versions follow the master they were made from */
  const ids = new Set(list.map((r) => r.id));
  const ordered = list
    .filter((r) => !r.masterId || !ids.has(r.masterId))
    .flatMap((r) => [r, ...list.filter((v) => v.masterId === r.id)]);

  const item = (r: StoredResume) => {
    const version = !!r.masterId && ids.has(r.masterId);
    const name = r.name || t('Untitled resume');
    return (
      <li key={r.id} className="card grid min-w-0 grid-cols-[auto_minmax(0,1fr)] content-start sm:flex sm:flex-col">
        {/* Pointer shortcut only: keyboard and screen readers use the Edit button */}
        <div
          aria-hidden="true"
          onClick={() => onOpen(r.id)}
          className="flex cursor-pointer justify-center self-start pl-4 pt-4 sm:h-72 sm:self-stretch sm:overflow-hidden sm:rounded-t-lg sm:border-b sm:border-rule sm:bg-tint sm:px-4"
        >
          <div className="[zoom:0.375] sm:[zoom:1]">
            <TemplateThumb resume={r.resume} width={PICTURE} />
          </div>
        </div>
        <div className="min-w-0 self-center p-4 pb-0 sm:self-auto">
          <p className="line-clamp-2 break-words text-lg font-semibold">{name}</p>
          {version && r.target ? (
            <p className="break-words text-sm font-bold">{t('Version for {role}', { role: r.target })}</p>
          ) : null}
          <p className="break-words text-sm text-muted">
            {t('{template} template · edited {when}', {
              template: t(TEMPLATES.find((x) => x.id === r.resume.style.template)?.name ?? ''),
              when: when(r.updatedAt, tag),
            })}
          </p>
        </div>
        <div className="col-span-2 mt-auto flex flex-wrap items-center gap-2 p-4">
          <Button variant="primary" size="sm" className="min-w-0 whitespace-normal" onClick={() => onOpen(r.id)}>
            {t('Edit')}
          </Button>
          <Button size="sm" className="min-w-0 whitespace-normal" onClick={() => onReview(r.id)}>
            {t('Review')}
          </Button>
          {!version && <TailorDialog t={t} master={r} onCreate={onCreate} onReview={onReview} />}
          <div className="ml-auto">
            <DownloadMenu
              label={t('More')}
              icon={<MoreHorizontal />}
              variant="ghost"
              iconOnly
              formats={[
                {
                  id: 'download',
                  label: t('Download'),
                  icon: <Download />,
                  onSelect: () => {
                    downloadResume(r.resume, r.name);
                    say(t(COPY.downloadDone));
                  },
                },
                {
                  id: 'duplicate',
                  label: t('Duplicate'),
                  icon: <Copy />,
                  onSelect: () =>
                    onCreate(structuredClone(r.resume), t('{name} (copy)', { name }), false, {
                      masterId: r.masterId,
                      target: r.target,
                      jobAdvert: r.jobAdvert,
                      quickStep: r.quickStep,
                    }),
                },
                { id: 'delete', label: t('Delete'), icon: <Trash2 />, onSelect: () => softDelete(r) },
              ]}
            />
          </div>
        </div>
      </li>
    );
  };

  const goto = (v: View) => {
    setView(v);
    window.scrollTo(0, 0);
  };
  return (
    <AppShell
      current={view}
      savedCount={list.length}
      onNavigate={(to) => (to === 'review' ? onReview() : goto(to))}
    >
          {view === 'overview' && (
            <>
              <section className="on-ink grid grid-cols-[minmax(0,1fr)] gap-8 overflow-hidden rounded-xl bg-ink px-5 pt-8 text-paper sm:px-10 sm:pt-12 lg:min-h-[min(46rem,calc(100dvh-4rem))] lg:grid-cols-[minmax(0,1fr)_45%] lg:px-8 lg:pt-8 xl:px-10">
                <div className="min-w-0 lg:self-center lg:pb-8">
                  <h1 className="max-w-[16ch] break-words text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl sm:leading-[1.05] lg:text-5xl lg:leading-[1.1] xl:text-6xl xl:leading-[1.05] [&:lang(ta)]:text-3xl [&:lang(ta)]:leading-snug sm:[&:lang(ta)]:text-4xl">
                    {t('Craft a resume that gets you')}{' '}
                    <span className="text-accent">{t('shortlisted')}</span>
                  </h1>
                  <p className="mt-5 max-w-[42ch] text-lg text-on-ink-muted">{t(COPY.tagline)}</p>
                  <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <Button
                      variant="accent"
                      className="whitespace-normal"
                      onClick={() => goto('templates')}
                    >
                      {t('Craft my resume')}
                    </Button>
                    <Button
                      className="whitespace-normal border-paper/40 bg-transparent text-paper hover:bg-paper hover:text-ink"
                      onClick={() => onReview()}
                    >
                      <ClipboardCheck />
                      {t('Review my resume')}
                    </Button>
                  </div>
                  <p className="mt-4 max-w-[48ch] text-balance text-sm text-on-ink-muted">
                    {t('Your CVs are saved on your device. Text is sent only when you use AI.')}
                  </p>
                </div>
                {/* The sheet runs off the hero's bottom edge, so the caption and "Play again" sit above it */}
                <div ref={measure} className="min-w-0 max-lg:max-h-80 max-lg:overflow-hidden lg:-mb-16 lg:self-end">
                  <p className="mb-1 text-balance text-center text-sm text-on-ink-muted">
                    {t('Example CV. Yellow marks what a recruiter reads first.')}
                  </p>
                  <div className="flex justify-center [&_button:hover]:bg-ink-hover [&_button:hover]:text-paper [&_button]:order-first [&_button]:text-on-ink-muted">
                    <ScanPage resume={demo} scan={scan} width={pageWidth} />
                  </div>
                </div>
              </section>
              <section className="mt-6 sm:mt-8" aria-labelledby="how-h">
                <h2 id="how-h" className="text-xl font-bold tracking-tight sm:text-2xl">
                  {t('How it works')}
                </h2>
                <ol className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {STEPS.map((s, i) => (
                    <li key={s.name}>
                      <button
                        type="button"
                        onClick={() => (s.go === 'templates' ? goto('templates') : onReview())}
                        className="group flex h-full w-full min-w-0 flex-col justify-start break-words rounded-md py-2 text-left"
                      >
                        <span className="text-lg font-semibold underline-offset-4 group-hover:underline">
                          {i + 1}. {t(s.name)}
                        </span>
                        <span className="mt-1 text-[15px] text-muted">{t(s.text)}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}

          {(view === 'templates' || (view === 'mine' && list.length === 0)) && (
            <Start onCreate={onCreate} />
          )}

          {view === 'mine' && list.length > 0 && (
            <section aria-labelledby="mine-h">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                  <h1 id="mine-h" className="text-2xl font-bold tracking-tight sm:text-3xl">
                    {t('My resumes')}
                  </h1>
                  <p className="mt-2 max-w-[70ch] text-[15px] text-muted">
                    {t(
                      'Keep one master resume, then use “Tailor” to make a separate version for each role you apply for.',
                    )}
                  </p>
                </div>
                <Button variant="accent" className="whitespace-normal py-1 sm:shrink-0" onClick={() => goto('templates')}>
                  <Plus />
                  {t('Craft my resume')}
                </Button>
              </div>
              <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {ordered.map(item)}
              </ul>
              <p className="mt-6 max-w-[70ch] text-[15px] text-muted">{t(COPY.savedHere)}</p>
            </section>
          )}
    </AppShell>
  );
}

/** Makes a separate copy of a master resume for one role, so the master stays untouched. */
function TailorDialog({
  t,
  master,
  onCreate,
  onReview,
}: {
  t: Translate;
  master: StoredResume;
  onCreate: Props['onCreate'];
  onReview: Props['onReview'];
}) {
  const [role, setRole] = useState('');
  const [ad, setAd] = useState('');
  const [showTarget, setShowTarget] = useState(false);
  const make = () => {
    const name = role.trim();
    if (!name) return;
    const copy: Resume = structuredClone(master.resume);
    if (showTarget) copy.profile.headline = t('Target role: {role}', { role: name });
    const jobAdvert = ad.trim();
    const id = onCreate(copy, `${master.name || t('Untitled resume')} – ${name}`, !jobAdvert, {
      masterId: master.id,
      target: name,
      jobAdvert: jobAdvert || undefined,
    });
    if (jobAdvert) onReview(id);
  };
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" className="min-w-0 whitespace-normal">
          {t('Tailor')}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={t('Tailor for a role')}
        description={t(
          'This makes a separate copy for one kind of job. Your master stays exactly as it is.',
        )}
      >
        <div className="grid gap-4">
          <div>
            <Label htmlFor="tailor-role">{t('Which role is this version for?')}</Label>
            <Input
              id="tailor-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder={t('For example: Business Analyst')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
            />
            <ul className="mt-2 flex flex-wrap gap-2">
              {ROLE_IDEAS.map((r) => (
                <li key={r}>
                  <button
                    type="button"
                    onClick={() => setRole(r)}
                    className="min-h-10 pointer-coarse:min-h-11 rounded-full border border-field px-3 text-sm font-semibold hover:border-ink hover:bg-tint"
                  >
                    {r}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <Label htmlFor="tailor-ad">{t('Job advert (optional)')}</Label>
            <Textarea id="tailor-ad" value={ad} onChange={(e) => setAd(e.target.value)} rows={4} maxLength={20000} />
          </div>
          <label className="flex min-h-11 items-start gap-2 py-2 text-[15px]">
            <input
              type="checkbox"
              className="mt-1 size-5 accent-ink"
              checked={showTarget}
              onChange={(e) => setShowTarget(e.target.checked)}
            />
            <span>{t('Show the role I’m applying for as the CV headline')}</span>
          </label>
          <DialogClose asChild>
            <Button variant="primary" disabled={!role.trim()} onClick={make}>
              {t(ad.trim() ? 'Compare with job advert' : 'Create version')}
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
