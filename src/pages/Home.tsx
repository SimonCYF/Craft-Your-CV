import { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardCheck, Copy, Download, Layers, Plus, Trash2 } from 'lucide-react';
import type { Resume, StoredResume, TemplateId } from '@/model/types';
import { exampleResume } from '@/model/presets';
import { TEMPLATES } from '@/render';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import Start from './Start';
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
/* Secondary resume actions: icon over a small label on phones, one quiet line from sm up */
const QUIET = 'min-w-0 flex-col gap-1 px-0 py-1 text-xs sm:flex-row sm:gap-2 sm:px-3 sm:text-sm lg:max-xl:min-w-11 lg:max-xl:px-2';
/* Labels give way to icons where a one-line row has no room for them */
const QUIET_LABEL = 'max-w-full truncate lg:max-xl:sr-only';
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
  const examples = useMemo(
    () =>
      Object.fromEntries(TEMPLATES.map((t) => [t.id, exampleResume(t.id)])) as Record<
        TemplateId,
        Resume
      >,
    [],
  );

  /* Tailored versions sit under the master they were made from */
  const ids = new Set(list.map((r) => r.id));
  const roots = list.filter((r) => !r.masterId || !ids.has(r.masterId));
  const versionsOf = (id: string) => list.filter((r) => r.masterId === id);

  const row = (r: StoredResume, version?: boolean) => (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-4 sm:p-5 lg:flex lg:gap-4">
      <TemplateThumb resume={r.resume} width={version ? 48 : 64} />
      <div className="min-w-0 lg:min-w-32 lg:flex-1">
        <p className="line-clamp-2 break-words text-lg font-semibold">{r.name || t('Untitled resume')}</p>
        <p className="break-words text-sm text-muted">
          {version && r.target ? (
            <>
              <span className="font-bold text-ink">
                {t('Version for {role}', { role: r.target })}
              </span>{' '}
              ·{' '}
            </>
          ) : null}
          {t('{template} template · edited {when}', {
            template: t(TEMPLATES.find((x) => x.id === r.resume.style.template)?.name ?? ''),
            when: when(r.updatedAt, tag),
          })}
        </p>
      </div>
      <div className="col-span-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:justify-end">
        <div className="col-span-2 grid auto-cols-fr grid-flow-col max-lg:order-last sm:ml-auto sm:flex sm:flex-wrap sm:gap-1 lg:ml-0">
          {!version && <TailorDialog t={t} master={r} onCreate={onCreate} onReview={onReview} />}
          <Button
            size="sm"
            variant="ghost"
            className={QUIET}
            title={t('Download')}
            onClick={() => {
              downloadResume(r.resume, r.name);
              say(t(COPY.downloadDone));
            }}
          >
            <Download />
            <span className={QUIET_LABEL}>{t('Download')}</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className={QUIET}
            title={t('Duplicate')}
            onClick={() =>
              onCreate(
                structuredClone(r.resume),
                t('{name} (copy)', { name: r.name || t('Untitled resume') }),
                false,
                { masterId: r.masterId, target: r.target, jobAdvert: r.jobAdvert, quickStep: r.quickStep },
              )
            }
          >
            <Copy />
            <span className={QUIET_LABEL}>{t('Duplicate')}</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className={QUIET}
            title={t('Delete')}
            onClick={() => softDelete(r)}
          >
            <Trash2 />
            <span className={QUIET_LABEL}>{t('Delete')}</span>
          </Button>
        </div>
        <Button size="sm" className="min-w-0 whitespace-normal" onClick={() => onReview(r.id)}>
          <ClipboardCheck />
          {t('Review')}
        </Button>
        <Button
          variant="primary"
          size="sm"
          className="min-w-0 whitespace-normal max-lg:order-first"
          onClick={() => onOpen(r.id)}
        >
          {t('Edit')}
        </Button>
      </div>
    </div>
  );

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
              <section className="on-ink overflow-hidden rounded-xl bg-ink px-5 pt-8 text-paper sm:px-10 sm:pt-12 lg:grid lg:grid-cols-[1fr_auto] lg:items-center lg:gap-10 lg:py-8">
                <div>
                  <h1 className="max-w-[20ch] break-words text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl sm:leading-[1.05] lg:text-5xl lg:leading-[1.1]">
                    {t('Craft a resume that gets you')}{' '}
                    <span className="text-accent">{t('shortlisted')}</span>
                  </h1>
                  <p className="mt-5 max-w-[54ch] text-lg text-on-ink-muted lg:mt-4">{t(COPY.tagline)}</p>
                  <div className="mt-7 flex flex-col gap-3 lg:mt-6 sm:flex-row sm:flex-wrap">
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
                </div>
                {/* On phones the page is cut off by the hero's bottom edge */}
                <div
                  className="rise mx-auto mt-8 h-40 w-fit sm:h-48 lg:mt-0 lg:h-auto"
                  aria-hidden
                >
                  <div className="-rotate-2 rounded-sm bg-paper p-2 shadow-pop transition-transform duration-500 ease-out hover:rotate-0">
                    <TemplateThumb resume={examples.classic} width={200} eager />
                  </div>
                </div>
              </section>
              <section className="mt-6 sm:mt-8" aria-labelledby="how-h">
                <h2 id="how-h" className="text-xl font-bold tracking-tight sm:text-2xl">
                  {t('How it works')}
                </h2>
                {/* The 1px gap over bg-rule draws the hairlines at every column count */}
                <ol className="card mt-4 grid gap-px overflow-hidden bg-rule sm:grid-cols-2 lg:grid-cols-4">
                  {STEPS.map((s, i) => (
                    <li key={s.name}>
                      <button
                        type="button"
                        onClick={() => (s.go === 'templates' ? goto('templates') : onReview())}
                        className="flex h-full w-full items-start gap-3 bg-paper p-4 text-left transition-colors duration-200 hover:bg-tint focus-visible:-outline-offset-4 sm:p-5 lg:flex-col"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink font-bold text-paper">
                          {i + 1}
                        </span>
                        <span className="min-w-0 break-words">
                          <span className="block text-lg font-semibold">{t(s.name)}</span>
                          <span className="mt-1 block text-[15px] text-muted">{t(s.text)}</span>
                        </span>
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
              <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4">
                {roots.map((r) => {
                  const versions = versionsOf(r.id);
                  return (
                    <li key={r.id} className="card">
                      {row(r)}
                      {versions.length > 0 && (
                        <ul className="mb-2 ml-6 divide-y divide-rule border-l-2 border-rule sm:ml-10">
                          {versions.map((v) => (
                            <li key={v.id}>{row(v, true)}</li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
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
        <Button size="sm" variant="ghost" className={QUIET} title={t('Tailor')}>
          <Layers />
          <span className={QUIET_LABEL}>{t('Tailor')}</span>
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
          <label className="flex items-start gap-2 text-[15px]">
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
