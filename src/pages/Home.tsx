import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  FolderOpen,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Resume, StoredResume, TemplateId } from '@/model/types';
import { exampleResume } from '@/model/presets';
import { NotAResumeError, readResumeFile } from '@/model/normalize';
import { TEMPLATES } from '@/render';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import Start from './Start';
import { TemplateThumb } from '@/components/TemplateThumb';
import { useToast } from '@/lib/toast';
import { downloadResume } from '@/lib/files';
import { COPY } from '@/copy';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useSidebar } from '@/components/useSidebar';
import { LanguageSelect, useI18n, type Translate } from '@/i18n';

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
}

const when = (ms: number, tag: string) =>
  new Date(ms).toLocaleString(tag, { dateStyle: 'medium', timeStyle: 'short' });

type View = 'overview' | 'templates' | 'mine';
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
const TABS = [
  ['overview', 'Home'],
  ['templates', 'Craft'],
  ['mine', 'My resumes'],
  ['review', 'Review'],
] as const;
/* Secondary resume actions: icon over a small label on phones, one quiet line from sm up */
const QUIET = 'min-w-0 flex-col gap-1 px-0 py-1 text-xs sm:flex-row sm:gap-2 sm:px-3 sm:text-sm';
const ROLE_IDEAS = ['Software Engineer', 'Business Analyst', 'IT Support', 'Project Manager'];

export default function Home({ list: all, onCreate, onOpen, onRemove, onReview }: Props) {
  const say = useToast();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelToggleRef = useRef<HTMLButtonElement>(null);
  const sb = useSidebar(toggleRef, panelToggleRef);
  const { t, tag } = useI18n();
  const fileInput = useRef<HTMLInputElement>(null);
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
  const [view, setView] = useState<View>(list.length ? 'mine' : 'overview');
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

  async function upload(file: File | undefined) {
    if (!file) return;
    try {
      const resume = await readResumeFile(file);
      onCreate(resume, resume.profile.fullName || file.name.replace(/\.(html?|json)$/i, ''), true);
      say(t(COPY.uploadDone));
    } catch (err) {
      say(
        t(
          err instanceof NotAResumeError
            ? COPY.uploadFailed
            : 'The file could not be opened. Try again.',
        ),
      );
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  const row = (r: StoredResume, version?: boolean) => (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-4 sm:p-5">
      <TemplateThumb resume={r.resume} width={sb.desktop ? 64 : 56} />
      <div className="min-w-0">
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
      <div className="col-span-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Button
          variant="primary"
          size="sm"
          className="min-w-0 whitespace-normal"
          onClick={() => onOpen(r.id)}
        >
          {t('Edit')}
        </Button>
        <Button size="sm" className="min-w-0 whitespace-normal" onClick={() => onReview(r.id)}>
          <ClipboardCheck />
          {t('Review')}
        </Button>
        <div className="col-span-2 grid auto-cols-fr grid-flow-col sm:ml-auto sm:gap-1 sm:flex sm:flex-wrap">
          {!version && <TailorDialog t={t} master={r} onCreate={onCreate} onReview={onReview} />}
          <Button
            size="sm"
            variant="ghost"
            className={QUIET}
            onClick={() => {
              downloadResume(r.resume, r.name);
              say(t(COPY.downloadDone));
            }}
          >
            <Download />
            <span className="max-w-full truncate">{t('Download')}</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className={QUIET}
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
            <span className="max-w-full truncate">{t('Duplicate')}</span>
          </Button>
          <Button size="sm" variant="ghost" className={QUIET} onClick={() => softDelete(r)}>
            <Trash2 />
            <span className="max-w-full truncate">{t('Delete')}</span>
          </Button>
        </div>
      </div>
    </div>
  );

  const goto = (v: View) => {
    setView(v);
    window.scrollTo(0, 0);
  };
  const crumb =
    view === 'overview' ? 'Home' : view === 'templates' ? 'Craft a resume' : 'My resumes';
  const NAV: {
    id: View | 'review' | 'upload';
    icon: typeof LayoutDashboard;
    label: string;
    hint: string;
  }[] = [
    { id: 'overview', icon: LayoutDashboard, label: 'Home', hint: 'Start here' },
    {
      id: 'templates',
      icon: LayoutTemplate,
      label: 'Craft a resume',
      hint: 'Upload, paste or start fresh',
    },
    {
      id: 'mine',
      icon: FolderOpen,
      label: 'My resumes',
      hint: list.length ? `${list.length} saved` : 'Nothing saved yet',
    },
    {
      id: 'review',
      icon: ClipboardCheck,
      label: 'Review a resume',
      hint: 'Score, fix, match a job',
    },
    { id: 'upload', icon: Upload, label: 'Upload to edit', hint: 'Open a file you downloaded' },
  ];
  const run = (id: (typeof NAV)[number]['id']) => {
    if (id === 'review') onReview();
    else if (id === 'upload') fileInput.current?.click();
    else goto(id);
    if (sb.panelOpen) sb.close();
  };

  return (
    <div
      className={`min-h-screen bg-tint lg:grid motion-safe:lg:transition-[grid-template-columns] motion-safe:lg:duration-200 ${sb.rail ? 'lg:grid-cols-[64px_minmax(0,1fr)]' : 'lg:grid-cols-[272px_minmax(0,1fr)]'}`}
    >
      {!sb.desktop && (
        <div className="on-ink flex items-center gap-3 bg-ink px-2 py-1 text-paper">
          <button
            ref={toggleRef}
            type="button"
            aria-label={t('Expand sidebar')}
            aria-expanded={sb.panelOpen}
            aria-controls="home-sidebar"
            onClick={sb.open}
            className="inline-flex size-11 items-center justify-center rounded-md hover:bg-ink-hover"
          >
            <Menu className="size-5" aria-hidden />
          </button>
          <p className="text-lg font-extrabold">
            <span className="text-accent">CV</span> {COPY.appName}
          </p>
        </div>
      )}
      {sb.panelOpen && (
        <div
          data-testid="sidebar-scrim"
          aria-hidden
          className="fixed inset-0 z-30 bg-scrim/60 lg:hidden"
          onClick={sb.close}
        />
      )}
      <aside
        id="home-sidebar"
        className={`on-ink overflow-hidden bg-ink text-paper lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col ${sb.panelOpen ? 'max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:flex max-lg:w-72 max-lg:max-w-[85vw] max-lg:flex-col max-lg:overflow-y-auto' : 'max-lg:hidden'}`}
        aria-label={t('Home menu')}
      >
        <div
          className={`flex items-center justify-between gap-2 px-3 pt-4 ${sb.rail ? 'lg:flex-col lg:px-2' : 'lg:px-4 lg:pt-5'}`}
        >
          <p className="text-lg font-extrabold">
            <span className="text-accent">CV</span>
            <span className={sb.rail ? 'hidden' : ''}> {COPY.appName}</span>
          </p>
          <button
            ref={panelToggleRef}
            type="button"
            aria-label={t(sb.rail ? 'Expand sidebar' : 'Collapse sidebar')}
            aria-expanded={sb.desktop ? !sb.collapsed : true}
            aria-controls="home-sidebar"
            onClick={() => (sb.desktop ? sb.setCollapsed(!sb.collapsed) : sb.close())}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-ink-hover"
          >
            {sb.rail ? (
              <PanelLeftOpen className="size-5" aria-hidden />
            ) : (
              <PanelLeftClose className="size-5" aria-hidden />
            )}
          </button>
        </div>
        <nav
          className={`flex flex-col gap-1 px-3 py-3 lg:mt-2 lg:flex-1 ${sb.rail ? 'lg:px-2' : ''}`}
        >
          {NAV.map((n) => {
            const on = n.id === view;
            const label = t(n.label);
            return (
              <button
                key={n.id}
                type="button"
                aria-current={on ? 'page' : undefined}
                aria-label={sb.rail ? label : undefined}
                title={sb.rail ? label : undefined}
                onClick={() => run(n.id)}
                className={`flex min-h-12 shrink-0 items-center gap-3 rounded-md px-3 text-left transition-colors duration-150 ${sb.rail ? 'justify-center px-0' : ''} ${on ? 'bg-accent text-on-accent' : 'hover:bg-ink-hover'}`}
              >
                <n.icon className="size-5 shrink-0" aria-hidden />
                <span className={`min-w-0 ${sb.rail ? 'hidden' : ''}`}>
                  <span className="block font-bold">{label}</span>
                  <span
                    className={`truncate text-sm block ${on ? 'text-on-accent' : 'text-on-ink-muted'}`}
                  >
                    {n.id === 'mine' && list.length
                      ? t('{n} saved', { n: list.length })
                      : t(n.hint)}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
        <div className={`px-3 pb-4 pt-2 lg:px-4 ${sb.rail ? 'hidden' : ''}`}>
          <LanguageSelect className="min-h-11 w-full rounded-md border border-paper/30 bg-ink px-2 text-[15px] font-semibold text-paper" />
          <ThemeToggle className="mt-2 w-full" />
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".html,.htm,.json,text/html,application/json"
          className="sr-only"
          aria-label={t('Upload a resume file')}
          onChange={(e) => upload(e.target.files?.[0])}
        />
        <div className={`px-5 pb-5 text-sm text-on-ink-muted ${sb.rail ? 'hidden' : ''}`}>
          <p>{t('No sign-up. No tracking. Your data stays on your device.')}</p>
          <p className="mt-2">
            {t('Need help?')}{' '}
            <a className="underline" href={`mailto:${COPY.contactEmail}`}>
              {COPY.contactEmail}
            </a>
          </p>
        </div>
      </aside>

      <div className="min-w-0" inert={sb.panelOpen || undefined}>
        <nav aria-label={t('Breadcrumb')} className="hidden px-8 pt-3 text-[15px] lg:block">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <button
                type="button"
                className="inline-flex min-h-11 items-center font-semibold underline-offset-2 hover:underline"
                onClick={() => goto('overview')}
              >
                {t('Home')}
              </button>
            </li>
            {view !== 'overview' && (
              <>
                <li aria-hidden>
                  <ChevronRight className="size-4 text-muted" />
                </li>
                <li aria-current="page" className="font-bold">
                  {t(crumb)}
                </li>
              </>
            )}
          </ol>
        </nav>

        <main
          className={`mx-auto max-w-5xl px-4 py-5 sm:px-8 lg:py-6 ${sb.desktop ? '' : 'pb-[calc(7rem+env(safe-area-inset-bottom))]'}`}
        >
          {view === 'overview' && (
            <>
              <section className="on-ink overflow-hidden rounded-xl bg-ink px-5 pt-8 text-paper sm:px-10 sm:pt-12 lg:grid lg:grid-cols-[1fr_auto] lg:items-center lg:gap-10 lg:py-14">
                <div>
                  <h1 className="max-w-[20ch] break-words text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl sm:leading-[1.05]">
                    {t('Craft a resume that gets you')}{' '}
                    <span className="text-accent">{t('shortlisted')}</span>
                  </h1>
                  <p className="mt-5 max-w-[54ch] text-lg text-on-ink-muted">{t(COPY.tagline)}</p>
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
                </div>
                {/* On phones the page is cut off by the hero's bottom edge */}
                <div
                  className="rise mx-auto mt-8 h-40 w-fit sm:h-48 lg:mt-0 lg:h-auto"
                  aria-hidden
                >
                  <div className="-rotate-2 rounded-sm bg-paper p-2 shadow-pop transition-transform duration-500 ease-out hover:rotate-0">
                    <TemplateThumb resume={examples.classic} width={sb.desktop ? 240 : 200} eager />
                  </div>
                </div>
              </section>
              <section className="mt-8 sm:mt-10" aria-labelledby="how-h">
                <h2 id="how-h" className="text-xl font-bold tracking-tight sm:text-2xl">
                  {t('How it works')}
                </h2>
                <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {STEPS.map((s, i) => (
                    <li key={s.name}>
                      <button
                        type="button"
                        onClick={() => (s.go === 'templates' ? goto('templates') : onReview())}
                        className="card flex h-full w-full items-start gap-3 p-4 text-left transition-colors duration-200 hover:border-ink sm:flex-col sm:p-5"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink font-bold text-paper">
                          {i + 1}
                        </span>
                        <span className="min-w-0">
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
              <h1 id="mine-h" className="text-2xl font-bold tracking-tight sm:text-3xl">
                {t('My resumes')}
              </h1>
              <p className="mt-2 max-w-[70ch] text-[15px] text-muted">
                {t(
                  'Keep one master resume, then use “Tailor” to make a separate version for each role you apply for.',
                )}
              </p>
              <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3">
                {roots.map((r) => {
                  const versions = versionsOf(r.id);
                  return (
                    <li key={r.id} className="card">
                      {row(r)}
                      {versions.length > 0 && (
                        <ul className="ml-4 border-t border-rule sm:ml-8">
                          {versions.map((v) => (
                            <li key={v.id} className="border-b border-rule last:border-b-0">
                              {row(v, true)}
                            </li>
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
        </main>
        {!sb.desktop && (
          <nav
            aria-label={t('Home menu')}
            className="pb-safe fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-rule bg-paper px-1 pt-1"
          >
            {TABS.map(([id, label]) => {
              const Icon = NAV.find((n) => n.id === id)!.icon;
              const on = id === view;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={on ? 'page' : undefined}
                  onClick={() => run(id)}
                  className={`flex min-h-12 min-w-0 flex-col items-center gap-0.5 rounded-md px-0.5 py-1 text-xs leading-tight ${on ? 'font-bold' : 'text-muted'}`}
                >
                  <span className={`rounded-full px-4 py-1 ${on ? 'bg-accent' : ''}`}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="line-clamp-2 w-full break-words">{t(label)}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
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
        <Button size="sm" variant="ghost" className={QUIET}>
          <Layers />
          <span className="max-w-full truncate">{t('Tailor')}</span>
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
