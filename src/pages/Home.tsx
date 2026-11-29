import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  FilePlus2,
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
import { blankResume, exampleResume } from '@/model/presets';
import { NotAResumeError, readResumeFile } from '@/model/normalize';
import { TEMPLATES } from '@/render';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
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
    extra?: Pick<StoredResume, 'masterId' | 'target'>,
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
    text: 'Pick a clean, ATS-friendly template and fill in the form.',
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
const ROLE_IDEAS = ['Software Engineer', 'Business Analyst', 'IT Support', 'Project Manager'];

export default function Home({ list: all, onCreate, onOpen, onRemove, onReview }: Props) {
  const say = useToast();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelToggleRef = useRef<HTMLButtonElement>(null);
  const sb = useSidebar(toggleRef, panelToggleRef);
  const { t, tag, locale } = useI18n();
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
    <li
      key={r.id}
      className={`grid items-center gap-3 border-b border-rule py-4 sm:grid-cols-[auto_1fr_auto] ${version ? 'ml-6 rounded-sm bg-tint px-4 sm:ml-10' : ''}`}
    >
      <div className="hidden sm:block">
        <TemplateThumb resume={r.resume} width={64} />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xl font-bold">{r.name || t('Untitled resume')}</p>
        <p className="text-[15px] text-muted">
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
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" size="sm" onClick={() => onOpen(r.id)}>
          {t('Edit')}
        </Button>
        <Button size="sm" onClick={() => onReview(r.id)}>
          <ClipboardCheck />
          {t('Review')}
        </Button>
        {!version && <TailorDialog t={t} master={r} onCreate={onCreate} />}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            downloadResume(r.resume, r.name);
            say(t(COPY.downloadDone));
          }}
        >
          <Download />
          {t('Download')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            onCreate(
              structuredClone(r.resume),
              t('{name} (copy)', { name: r.name || t('Untitled resume') }),
              false,
              r.masterId ? { masterId: r.masterId, target: r.target } : undefined,
            )
          }
        >
          <Copy />
          {t('Duplicate')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="sm:ml-1 sm:rounded-l-none sm:border-l-rule sm:pl-3"
          onClick={() => softDelete(r)}
        >
          <Trash2 />
          {t('Delete')}
        </Button>
      </div>
    </li>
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
    { id: 'templates', icon: LayoutTemplate, label: 'Craft a resume', hint: 'Pick a template' },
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
      className={`min-h-screen bg-paper lg:grid motion-safe:lg:transition-[grid-template-columns] motion-safe:lg:duration-200 ${sb.rail ? 'lg:grid-cols-[64px_minmax(0,1fr)]' : 'lg:grid-cols-[272px_minmax(0,1fr)]'}`}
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
            className="inline-flex size-11 items-center justify-center rounded-sm border-2 border-transparent hover:border-paper"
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
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm border-2 border-transparent hover:border-paper"
          >
            {sb.rail ? (
              <PanelLeftOpen className="size-5" aria-hidden />
            ) : (
              <PanelLeftClose className="size-5" aria-hidden />
            )}
          </button>
        </div>
        <div className={`px-3 pt-2 lg:px-4 ${sb.rail ? 'hidden' : ''}`}>
          <LanguageSelect className="min-h-11 w-full rounded-sm border border-paper bg-ink px-2 text-[15px] font-semibold text-paper" />
          <ThemeToggle className="mt-3 w-full" />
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
                className={`flex min-h-12 shrink-0 items-center gap-3 rounded-sm border-2 px-3 text-left transition-colors duration-150 ${sb.rail ? 'justify-center px-0' : ''} ${on ? 'border-accent bg-accent text-on-accent' : 'border-transparent hover:border-paper'}`}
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
        <nav
          aria-label={t('Breadcrumb')}
          className="border-b border-rule px-5 py-3 text-[15px] sm:px-10"
        >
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

        <main className="mx-auto max-w-5xl px-5 py-8 sm:px-10">
          {view === 'overview' && (
            <>
              <section className="on-ink grid items-center gap-10 bg-ink px-6 py-10 text-paper sm:px-10 sm:py-14 lg:grid-cols-[1fr_auto]">
                <div>
                  <h1 className="max-w-[20ch] text-4xl font-extrabold uppercase leading-[.98] tracking-tight sm:text-6xl">
                    {t('Craft a resume that gets you')}{' '}
                    <span className="text-accent">{t('shortlisted')}</span>
                  </h1>
                  <p className="mt-6 max-w-[54ch] text-lg text-on-ink-muted">{t(COPY.tagline)}</p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Button
                      variant="accent"
                      className="border-accent"
                      onClick={() => goto('templates')}
                    >
                      {t('Craft my resume')}
                    </Button>
                    <Button
                      className="border-paper text-paper hover:bg-paper hover:text-ink"
                      onClick={() => onReview()}
                    >
                      <ClipboardCheck />
                      {t('Review my resume')}
                    </Button>
                  </div>
                </div>
                <div className="rise hidden lg:block" aria-hidden>
                  <div className="-rotate-2 rounded-sm bg-paper p-2 shadow-[0_18px_40px_-12px_color-mix(in_srgb,var(--color-shadow)_55%,transparent)] transition-transform duration-500 ease-out hover:rotate-0">
                    <TemplateThumb resume={examples.classic} width={240} eager />
                  </div>
                </div>
              </section>
              <section className="mt-12" aria-labelledby="how-h">
                <h2
                  id="how-h"
                  className="border-b-[3px] border-ink pb-3 text-2xl font-bold tracking-tight sm:text-3xl"
                >
                  {t('How it works')}
                </h2>
                <ol className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
                  {STEPS.map((s, i) => (
                    <li key={s.name}>
                      <button
                        type="button"
                        onClick={() => (s.go === 'templates' ? goto('templates') : onReview())}
                        className="h-full w-full rounded-none border-t-[3px] border-ink px-1 pb-4 pt-4 text-left transition-colors duration-200 hover:bg-tint"
                      >
                        <p className="flex items-center gap-2 text-xl font-semibold">
                          <span className="grid size-8 place-items-center rounded-sm bg-accent font-bold">
                            {i + 1}
                          </span>
                          {t(s.name)}
                        </p>
                        <p className="mt-2 text-[15px] text-muted">{t(s.text)}</p>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}

          {view === 'templates' && (
            <section aria-labelledby="templates-h">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b-[3px] border-ink pb-3">
                <h1 id="templates-h" className="text-3xl font-bold tracking-tight sm:text-4xl">
                  {t('Craft a resume')}
                </h1>
                <p className="max-w-[60ch] text-[15px] text-muted">
                  {t(
                    'Applying for jobs? Choose Classic. Many employers run resumes through screening software (called an ATS) before a person reads them, and Classic is built to be read correctly by it. Bold and Sidebar look more designed, so use them to share with people directly. You can switch template and colours at any time.',
                  )}
                </p>
              </div>
              <ul className="mt-6 grid gap-10 md:grid-cols-3">
                {TEMPLATES.map((tp) => (
                  <li key={tp.id} className="flex flex-col gap-4">
                    <TemplateThumb resume={examples[tp.id]} />
                    <div className="flex-1">
                      <h3 className="flex flex-wrap items-center gap-2 text-xl font-semibold">
                        {t(tp.name)}
                      </h3>
                      <p className="mt-1 text-muted">{t(tp.description)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        onClick={() => onCreate(blankResume(tp.id, locale), t('My resume'))}
                      >
                        {t('Use {name}', { name: t(tp.name) })}
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => onCreate(exampleResume(tp.id, locale), t('My resume'))}
                      >
                        <FilePlus2 />
                        {t('Start with an example')}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {view === 'mine' && (
            <section aria-labelledby="mine-h">
              <div className="border-b-[3px] border-ink pb-3">
                <h1 id="mine-h" className="text-3xl font-bold tracking-tight sm:text-4xl">
                  {t('My resumes')}
                </h1>
              </div>
              {list.length === 0 ? (
                <div className="mt-6 max-w-[60ch]">
                  <p className="text-muted">{t(COPY.emptyList)}</p>
                  <Button variant="primary" className="mt-4" onClick={() => goto('templates')}>
                    {t('Craft my resume')}
                  </Button>
                </div>
              ) : (
                <>
                  <p className="mt-4 max-w-[70ch] text-[15px] text-muted">
                    {t(
                      'Keep one master resume, then use “Tailor” to make a separate version for each role you apply for.',
                    )}
                  </p>
                  <ul>
                    {roots.map((r) => (
                      <Fragment key={r.id}>
                        {row(r)}
                        {versionsOf(r.id).map((v) => row(v, true))}
                      </Fragment>
                    ))}
                  </ul>
                </>
              )}
              <p className="mt-6 max-w-[70ch] text-[15px] text-muted">{t(COPY.savedHere)}</p>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

/** Makes a separate copy of a master resume for one role, so the master stays untouched. */
function TailorDialog({
  t,
  master,
  onCreate,
}: {
  t: Translate;
  master: StoredResume;
  onCreate: Props['onCreate'];
}) {
  const [role, setRole] = useState('');
  const [setTitle, setSetTitle] = useState(true);
  const make = () => {
    const name = role.trim();
    if (!name) return;
    const copy: Resume = structuredClone(master.resume);
    if (setTitle) {
      if (!copy.profile.headline || copy.profile.headline === copy.profile.title)
        copy.profile.headline = name;
      copy.profile.title = name;
    }
    onCreate(copy, `${master.name || t('Untitled resume')} – ${name}`, true, {
      masterId: master.id,
      target: name,
    });
  };
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          <Layers />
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
                    className="min-h-10 pointer-coarse:min-h-11 rounded-sm border border-muted px-2.5 text-sm font-semibold hover:border-ink hover:bg-tint"
                  >
                    {r}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <label className="flex items-start gap-2 text-[15px]">
            <input
              type="checkbox"
              className="mt-1 size-5 accent-ink"
              checked={setTitle}
              onChange={(e) => setSetTitle(e.target.checked)}
            />
            <span>{t('Use this role as the job title at the top of the resume')}</span>
          </label>
          <p className="text-[15px] text-muted">
            {t(
              'Next: reorder sections, lead with the bullets that fit this role, then use Review → Job match with a real advert.',
            )}
          </p>
          <DialogClose asChild>
            <Button variant="primary" disabled={!role.trim()} onClick={make}>
              {t('Create version')}
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
