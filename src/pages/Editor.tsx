import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, ClipboardCheck, Eye, FileText, Loader2, Monitor, PencilLine, Printer, Smartphone } from 'lucide-react';
import type { Colors, LinkItem, Profile, QuickStep, Resume, Section, StoredResume } from '@/model/types';
import { blankSection } from '@/model/normalize';
import { renderResume } from '@/render';
import { Tabs } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { AccordionRow, DragHandle, Field, ImageField, ListEditor, More, Pair, RemoveButton, Sortable, SortableRow, moved } from '@/components/form';
import { DownloadMenu } from '@/components/DownloadMenu';
import { nextStep } from '@/lib/nextStep';
import { findExampleLeftovers, type Leftover } from '@/lib/exampleLeftovers';
import { Preview, type CvPart, type PreviewHandle } from '@/components/Preview';
import { useToast } from '@/lib/toast';
import { fitToPages } from '@/lib/fit';
import { downloadResume, readPhoto } from '@/lib/files';
import { cn } from '@/lib/utils';
import { COPY } from '@/copy';
import { LanguageSelect, retitle, useI18n, useT } from '@/i18n';
import type { SaveState } from '@/App';
import { AddSection } from '@/pages/editor/AddSection';
import { LookControls } from '@/pages/editor/LookControls';
import { SectionForm, type PickImage } from '@/pages/editor/SectionForm';

interface Props {
  item: StoredResume;
  saveState: SaveState;
  onChange: (patch: Partial<Pick<StoredResume, 'name' | 'resume' | 'quickStep'>>) => void;
  onBack: () => void;
  onReview: () => void;
  initialSection?: string | null;
  initialEntry?: number;
}

/** Printable height of one A4 page (px at 96 dpi, after the template's print margins). Bold prints as one tall web page, so it has none. */
const PAGE_HEIGHT: Record<StoredResume['resume']['style']['template'], number | null> = { classic: 1017, sidebar: 1081, bold: null };
const SAVE_TEXT: Record<SaveState, string> = { saved: 'Saved in this browser', saving: 'Saving…', failed: 'Not saved' };   // English keys; translated where shown
const QUICK_STEPS: QuickStep[] = ['Your details', 'Experience', 'Education', 'Skills'];

export default function Editor({ item, saveState, onChange, onBack, onReview, initialSection, initialEntry }: Props) {
  const say = useToast();
  const { t, locale } = useI18n();
  const { resume } = item;
  /* When the app language changes, stock section titles and the downloaded-file language follow it (titles you renamed are left alone) */
  const lastLocale = useRef(locale);
  useEffect(() => {
    if (lastLocale.current === locale) return;
    lastLocale.current = locale;
    const sections = resume.sections.map((s) => { const n = retitle(s.title, locale); return n && n !== s.title ? { ...s, title: n } : s; });
    onChange({ resume: { ...resume, sections, style: { ...resume.style, lang: locale } } });
  }, [locale]);   // eslint-disable-line react-hooks/exhaustive-deps
  const preview = useRef<PreviewHandle>(null);
  const formPane = useRef<HTMLDivElement>(null);
  const [phone, setPhone] = useState(false);
  const [pageView, setPageView] = useState(true);
  const [pages, setPages] = useState<number | null>(null);
  const pageHeight = PAGE_HEIGHT[resume.style.template];
  const [pane, setPane] = useState<'edit' | 'preview'>('edit');   // small screens show one at a time
  const [fitFailed, setFitFailed] = useState(false);
  const { pages: limit } = resume.style;
  const fitFailedShown = !!limit && !!pageHeight && fitFailed;   // no limit: nothing can fail

  /* With a page limit, find the largest text size that still fits (measured at A4 width, independent of the stored size) and keep it in the resume.
     The key is the resume drawn at full size, so storing the result does not set this off again. */
  /* Setters read the newest resume, so an Undo pressed later never writes over edits made since */
  const [latest] = useState(() => { let v = resume; return { get: () => v, put: (r: Resume) => { v = r; } }; });   // not a ref: setters passed down during render read it
  useEffect(() => { latest.put(resume); });
  const set = (patch: Partial<Resume>) => onChange({ resume: { ...latest.get(), ...patch } });
  const fitKey = useMemo(() => JSON.stringify({ ...resume, style: { ...resume.style, fit: 1 } }), [resume]);
  useEffect(() => {
    if (!limit || !pageHeight) { if (resume.style.fit !== 1) set({ style: { ...resume.style, fit: 1 } }); return; }
    let live = true;
    const timer = window.setTimeout(() => {
      fitToPages(resume, limit, pageHeight).then((r) => {
        if (!live) return;
        setFitFailed(!r.ok);
        if (Math.abs(r.fit - resume.style.fit) > 0.002) set({ style: { ...resume.style, fit: r.fit } });
      });
    }, 400);
    return () => { live = false; window.clearTimeout(timer); };
  }, [fitKey, limit, pageHeight]);   // eslint-disable-line react-hooks/exhaustive-deps

  const html = useMemo(() => renderResume(resume, { preview: true }), [resume]);

  const setProfile = (patch: Partial<Profile>) => set({ profile: { ...latest.get().profile, ...patch } });
  const setColors = (patch: Partial<Colors>) => set({ style: { ...latest.get().style, colors: { ...latest.get().style.colors, ...patch } } });
  const setSections = (sections: Section[]) => set({ sections });
  const setSection = (id: string, patch: Partial<Section>) => setSections(latest.get().sections.map((s) => (s.id === id ? ({ ...s, ...patch } as Section) : s)));
  const removeSection = (s: Section, index: number) => {
    const title = s.title || t('Untitled');
    setSections(latest.get().sections.filter((x) => x.id !== s.id));
    say(t('Removed “{title}”', { title }), { duration: 8000, action: { label: t('Undo'), onClick: () => {
      const now = latest.get().sections.slice();
      now.splice(Math.min(index, now.length), 0, s);
      setSections(now);
    } } });
  };
  const [tab, setTab] = useState<'content' | 'design'>('content');
  const [openRow, setOpenRow] = useState<string | null>(initialSection ?? 'details');   // one at a time: 'details' or a section id
  /* A request to show one part of the form. `n` remounts that section's form so the wanted entry is open even if the section already was. */
  const [jump, setJump] = useState<(CvPart & { n: number; focus?: string }) | null>(initialSection ? { section: initialSection, entry: initialEntry, n: 0 } : null);
  const jumpTo = (part: CvPart, focus?: string) => {
    setTab('content');
    setPane('edit');
    setOpenRow(part.section);
    setJump({ ...part, focus, n: (jump?.n ?? 0) + 1 });
  };
  const quickStep = initialSection ? null : item.quickStep ?? null;
  const quickHeading = useRef<HTMLHeadingElement>(null);
  const quickIndex = quickStep ? QUICK_STEPS.indexOf(quickStep) : -1;
  const sectionFor = (step: QuickStep) => resume.sections.find((s) =>
    retitle(s.title, 'en') === step && s.type === (step === 'Skills' ? 'tags' : 'timeline'),
  );
  const quickSection = quickStep ? sectionFor(quickStep) : undefined;
  const changeQuickStep = (step: QuickStep) => {
    setJump(null);
    onChange({ quickStep: step });
    setPane('edit');
    requestAnimationFrame(() => quickHeading.current?.focus());
  };
  const FIELD = 'input:not([type=file], [type=radio], [type=color]), textarea';
  /* Smooth scrolling is skipped on purpose: 'auto' respects people who ask for less motion and never fights the accordion */
  useEffect(() => {
    if (!jump) return;
    const row = document.getElementById(quickStep ? 'quick-card' : jump.section === 'details' ? 'group-details' : 'section-' + jump.section);
    const scope = (jump.entry === undefined ? null : row?.querySelector(`[data-entry="${jump.entry}"]`)) ?? row;
    scope?.scrollIntoView?.({ behavior: 'auto', block: 'start' });
    if (!jump.focus) return;
    const target = scope?.querySelector<HTMLElement>(jump.focus) ?? scope?.querySelector<HTMLElement>(FIELD)
      ?? scope?.querySelector<HTMLElement>('[data-body] button[aria-expanded]') ?? scope?.querySelector<HTMLElement>('[data-body] button');
    target?.focus({ preventScroll: true });
  }, [jump]);   // eslint-disable-line react-hooks/exhaustive-deps
  /* Show on the CV what was just opened in the form, unless the preview is the hidden pane of a small screen */
  const reveal = (part: CvPart) => { if (!window.matchMedia?.('(width < 45rem)').matches) preview.current?.reveal(part); };
  const toggleRow = (id: string) => {
    const next = openRow === id ? null : id;
    setOpenRow(next);
    setJump(null);
    if (next) {
      reveal({ section: id });
      requestAnimationFrame(() => document.getElementById(id === 'details' ? 'group-details' : 'section-' + id)?.scrollIntoView?.({ behavior: 'auto', block: 'start' }));
    }
  };
  const onPick = (part: CvPart) => {
    if (!quickStep) return jumpTo(part, FIELD);
    const step = part.section === 'details' ? 'Your details' : QUICK_STEPS.find((q) => sectionFor(q)?.id === part.section);
    if (!step) return;
    onChange({ quickStep: step });
    setPane('edit');
    setJump({ ...part, focus: FIELD, n: (jump?.n ?? 0) + 1 });
  };
  const hint = nextStep(resume);
  const goNext = () => {
    if (!hint) return;
    const section = hint.target === 'details' ? 'details' : hint.section ?? resume.sections.find((s) => sectionSummary(s, t) === t('Empty'))?.id;
    if (!section) { document.getElementById('add-section')?.querySelector('button')?.focus(); return; }
    const focus = hint.id === 'summary' ? 'textarea'
      : hint.id === 'contact' ? (resume.profile.fullName.trim() ? 'input[type=email]' : 'input')
      : hint.id === 'bullets' ? 'textarea[aria-label]'
      : FIELD;
    jumpTo({ section, entry: hint.entry }, focus);
    reveal({ section, entry: hint.entry });
  };
  const download = () => { downloadResume(resume, item.name); say(t(COPY.downloadDone)); };
  /* Example text left in the CV: ask once before PDF or .html, never block */
  const [leftovers, setLeftovers] = useState<{ items: Leftover[]; go: () => void } | null>(null);
  const guard = (go: () => void) => {
    const items = findExampleLeftovers(resume, t);
    if (items.length) setLeftovers({ items, go }); else go();
  };
  const print = () => guard(() => {
    setPane('preview');
    preview.current?.print();
  });
  const formats = [
    { id: 'pdf', label: t('Save as PDF'), icon: <Printer />, onSelect: print },
    { id: 'html', label: t('Download .html'), icon: <FileText />, onSelect: () => guard(download) },
  ];

  const p = resume.profile;
  const hasMore = !!(p.headline.trim() || p.photo || p.links.length || p.qrUrl || p.qrLabel.trim() || p.footerNote.trim());
  /* Reads a picked picture, then hands the result on; tells the person if the file was not a picture */
  const pick: PickImage = (read, then) => async (file) => { try { then(await read(file)); } catch { say(t(COPY.photoFailed)); } };
  /* One column, then phone beside city, then (wide tablets) name | job title and email | phone. Bottom-aligned because Job title has a hint. */
  const contactFields = (
    <div className="@container">
      <div className="grid grid-cols-1 items-end gap-3.5 @[25rem]:grid-cols-2">
        <Field className={cn('col-span-full', !quickStep && '@lg:col-span-1')} label={t('Full name')} autoComplete="name" placeholder={t('Your first and last name')} value={p.fullName} onChange={(fullName) => setProfile({ fullName })} />
        {!quickStep && <Field className="col-span-full @lg:col-span-1" label={t('Job title')} autoComplete="organization-title" hint={t('Short. For example: Graphic Designer.')} value={p.title} onChange={(title) => setProfile({ title })} />}
        <Field className="col-span-full @lg:col-span-1" label={t('Email')} placeholder="name@email.com" type="email" autoComplete="email" value={p.email} onChange={(email) => setProfile({ email })} />
        <Field label={t('Phone (optional)')} type="tel" autoComplete="tel" value={p.phone} onChange={(phone) => setProfile({ phone })} />
        <Field className="@lg:col-span-full" label={t('City, country')} placeholder="Kuala Lumpur, Malaysia" value={p.location} onChange={(location) => setProfile({ location })} />
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh flex-col bg-tint">
      <header className="on-ink flex min-h-15 items-center gap-1.5 bg-ink py-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] text-paper sm:gap-3">
        <Button variant="ghost" size="sm" className="shrink-0 text-paper hover:bg-ink-hover max-sm:size-11 max-sm:px-0" onClick={onBack}><ArrowLeft /><span className="max-sm:sr-only">{t('My resumes')}</span></Button>
        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
          <label htmlFor="resume-name" className="sr-only">{t('Name of this resume (only you see it)')}</label>
          <Input id="resume-name" value={item.name} onChange={(e) => onChange({ name: e.target.value })} className="min-w-0 max-w-72 border-ink-hover bg-ink-hover font-bold text-paper sm:min-w-24" />
          <p role="status" className={cn('flex min-w-0 items-center gap-1.5 text-sm lg:shrink-0 [&_svg]:shrink-0', saveState === 'failed' ? 'font-bold text-accent' : 'text-on-ink-muted')}>
            {saveState === 'saved' ? <Check className="size-4" aria-hidden /> : saveState === 'saving' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
            <span className="sr-only lg:not-sr-only lg:truncate">{t(SAVE_TEXT[saveState])}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <LanguageSelect compact className="min-h-10 pointer-coarse:min-h-11 max-w-36 rounded-md border border-rule bg-ink-hover px-2 text-sm font-semibold text-paper" />
          {quickStep ? (
            <Button size="sm" variant="accent" className="max-sm:size-11 max-sm:px-0" onClick={print}><Printer /><span className="max-sm:sr-only">{t('Save as PDF')}</span></Button>
          ) : <>
            <Button size="sm" className="border-paper/40 bg-transparent text-paper hover:bg-paper hover:text-ink max-tab:hidden" onClick={onReview}><ClipboardCheck />{t('Review')}</Button>
            <DownloadMenu formats={formats} />
          </>}
        </div>
      </header>
      <Dialog open={!!leftovers} onOpenChange={(o) => { if (!o) setLeftovers(null); }}>
        {leftovers ? (
          <DialogContent title={t('Example text is still in your CV')} description={t('These lines came from the example. Replace or delete them before you send your CV.')}>
            <ul className="grid gap-2 text-[15px]">
              {leftovers.items.slice(0, 8).map((x, i) => (
                <li key={i} className="border-l-2 border-ink pl-3"><span className="block text-sm text-muted">{x.where}</span><span className="break-words">{x.text}</span></li>
              ))}
            </ul>
            {leftovers.items.length > 8 ? <p className="mt-2 text-sm text-muted">{t('+{n} more', { n: leftovers.items.length - 8 })}</p> : null}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => { const go = leftovers.go; setLeftovers(null); go(); }}>{t('Download anyway')}</Button>
              <Button variant="primary" onClick={() => setLeftovers(null)}>{t('Keep editing')}</Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
      {saveState === 'failed' ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-accent px-3 py-2 font-semibold text-on-accent sm:px-4">
          <p className="min-w-0 flex-1">{t('Your latest changes are not saved in this browser. Download a copy now so you do not lose your work.')}</p>
          <Button size="sm" variant="primary" onClick={download}>{t('Download a copy')}</Button>
        </div>
      ) : null}

      <div className="px-safe grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] tab:grid-cols-[45%_minmax(0,1fr)] lg:grid-cols-[440px_minmax(0,1fr)] xl:grid-cols-[480px_minmax(0,1fr)]">
        <div ref={formPane} className={cn('relative min-h-0 overflow-y-auto overscroll-contain bg-tint pb-10 tab:border-r tab:border-rule lg:pb-16', pane === 'preview' && 'hidden tab:block')}>
          {!quickStep && (
            <div className="sticky top-0 z-20 bg-tint px-3 py-3 sm:px-4">
              <Tabs label={`${t('Content')} / ${t('Design')}`} value={tab} onChange={(id) => { setTab(id); if (formPane.current) formPane.current.scrollTop = 0; }} className="mx-auto max-w-3xl"
                items={[{ id: 'content', label: t('Content') }, { id: 'design', label: t('Design') }]} />
            </div>
          )}
          <div className={cn('mx-auto max-w-3xl px-3 sm:px-4', quickStep && 'pt-4')}>
          {quickStep ? (
            <>
              <nav aria-label={t('Build your resume')} className="grid grid-cols-4 gap-2">
                {QUICK_STEPS.map((step, i) => (
                  <button key={step} type="button" aria-current={step === quickStep ? 'step' : undefined} onClick={() => changeQuickStep(step)}
                    className={cn('flex min-h-11 min-w-0 flex-col gap-1.5 rounded-sm py-1 text-left text-xs sm:text-sm', step === quickStep ? 'font-bold' : 'font-semibold text-muted hover:text-ink')}>
                    <span aria-hidden className={cn('h-1.5 w-full rounded-full', i < quickIndex ? 'bg-ink' : i === quickIndex ? 'bg-accent' : 'bg-rule')} />
                    <span className="w-full [overflow-wrap:anywhere]">{t(step)}</span>
                  </button>
                ))}
              </nav>
              <section id="quick-card" className="card mt-3 grid grid-cols-1 gap-3 p-4 sm:p-5">
                <h2 ref={quickHeading} tabIndex={-1} className="text-lg font-semibold">{t(quickStep)}</h2>
                {quickStep === 'Your details' ? contactFields : (
                  <>
                    {quickStep === 'Experience' && <p className="text-sm text-muted">{t('Start with your most recent job, internship, volunteer role or project.')}</p>}
                    {quickStep === 'Education' && <p className="text-sm text-muted">{t('Add a qualification if it helps your application, or move on to Skills.')}</p>}
                    {quickSection ? (
                      <SectionForm key={`${quickSection.id}-${jump?.section === quickSection.id ? jump.n : 0}`} section={quickSection} onChange={(patch) => setSection(quickSection.id, patch)} pick={pick} quick={quickStep}
                        initialEntry={jump?.section === quickSection.id ? jump.entry : undefined} />
                    ) : (
                      <Button size="sm" onClick={() => setSections([...resume.sections, blankSection(quickStep === 'Skills' ? 'tags' : 'timeline', t(quickStep))])}>{t('Add section')}</Button>
                    )}
                  </>
                )}
              </section>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {quickIndex > 0 && <Button onClick={() => changeQuickStep(QUICK_STEPS[quickIndex - 1])}>{t('Back')}</Button>}
                {quickIndex < QUICK_STEPS.length - 1 ? <Button variant="primary" className="max-sm:flex-1" onClick={() => changeQuickStep(QUICK_STEPS[quickIndex + 1])}>{t('Next')}</Button> : (
                  <Button className="max-sm:flex-1" onClick={onReview}>{t('Review')}</Button>
                )}
                <Button variant="ghost" className="text-muted max-sm:basis-full" onClick={() => {
                  onChange({ quickStep: null });
                  setOpenRow(quickStep === 'Your details' ? 'details' : quickSection?.id ?? 'details');
                  setJump(null);
                }}>{t('Open full editor')}</Button>
              </div>
            </>
          ) : tab === 'design' ? (
            <div className="pt-2">
              <LookControls resume={resume} set={set} setColors={setColors} pageHeight={pageHeight} fitFailed={fitFailedShown} />
            </div>
          ) : null}
          {/* Hidden, not unmounted, on the Design tab, so open entries stay open */}
          {!quickStep && <div hidden={tab !== 'content'}>
          {hint ? (
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-sand p-3">
              <p className="min-w-40 flex-1 text-[15px]"><span className="font-bold">{t('Next step')}: </span>{t(hint.message, hint.params)}</p>
              <Button size="sm" onClick={goNext}>{t(hint.action)}</Button>
            </div>
          ) : null}
          <p className="pb-1 text-sm text-muted max-tab:hidden">{t('Tap or click any part of the CV to edit it.')}</p>

          <AccordionRow id="group-details" title={t('Your details')} status={[p.fullName, p.email].filter((x) => x.trim()).join(' · ') || t('Empty')} open={openRow === 'details'} onToggle={() => toggleRow('details')}>
            {contactFields}
            <Field label={t('One or two sentences about you')} multiline placeholder={t('Say what you do and who you do it for, in one or two sentences.')} value={p.summary} onChange={(summary) => setProfile({ summary })} />
            <More label={t('More options')} defaultOpen={hasMore}>
              <Field label={t('Line under your name')} placeholder={t('Optional. Replaces the job title under your name.')} value={p.headline} onChange={(headline) => setProfile({ headline })} />
              <h3 className="pt-3 text-base font-bold">{t('Photo (optional)')}</h3>
              <ImageField label={t('Your picture')} shape="portrait" value={p.photo}
                hint={t('A head-and-shoulders portrait works best. It is cropped to 4:5 and stored inside the resume file. The resume looks fine without one.')}
                onPick={pick(readPhoto, (photo) => setProfile({ photo }))} onRemove={() => setProfile({ photo: '' })} />
              <h3 className="pt-3 text-base font-bold">{t('Links (GitHub, LinkedIn, portfolio)')}</h3>
              <ListEditor<LinkItem> items={p.links} onChange={(links) => setProfile({ links })} noun="link" label={(l) => l.label} blank={() => ({ label: '', url: '' })}>
                {(l, s) => (<>
                  <Pair>
                    <Field label={t('Name')} value={l.label} onChange={(label) => s({ label })} />
                    <Field label={t('Web address')} type="url" hint={t('Paste the full address, starting with https://')} value={l.url} onChange={(url) => s({ url })} />
                  </Pair>
                </>)}
              </ListEditor>
              <h3 className="pt-3 text-base font-bold">{t('QR code (optional)')}</h3>
              <Field label={t('Web address the code opens')} type="url" hint={t('People scan it with their phone camera. Handy on a printed resume. Leave empty for no code.')} value={p.qrUrl} onChange={(qrUrl) => setProfile({ qrUrl })} />
              {p.links.filter((l) => l.label && l.url).length ? (
                <div className="flex flex-wrap gap-2">
                  {p.links.filter((l) => l.label && l.url).map((l, i) => (
                    <Button key={i} size="sm" onClick={() => setProfile({ qrUrl: l.url, qrLabel: p.qrLabel || t('Scan for my {label}', { label: l.label }) })}>{t('Use my {label}', { label: l.label })}</Button>
                  ))}
                </div>
              ) : null}
              <Field label={t('Text beside the code')} hint={t('For example: Scan for my LinkedIn.')} value={p.qrLabel} onChange={(qrLabel) => setProfile({ qrLabel })} />
              {p.qrUrl.length > 300 ? <p role="status" className="rounded-md border border-ink p-3 text-[15px] font-semibold">{t(COPY.qrTooLong)}</p> : null}
              <Field label={t('Small text at the bottom (optional)')} value={p.footerNote} onChange={(footerNote) => setProfile({ footerNote })} />
            </More>
          </AccordionRow>

          <div>
            <Sortable ids={resume.sections.map((s) => s.id)} onMove={(from, to) => setSections(moved(resume.sections, from, to))}>
              {resume.sections.map((s, index) => {
                const what = t('{title} section', { title: s.title || t('untitled') });
                const wanted = jump?.section === s.id ? jump : null;
                return (
                  <SortableRow key={s.id} id={s.id}>
                    <AccordionRow id={'section-' + s.id} title={s.title || t('Untitled section')} status={sectionSummary(s, t)} open={openRow === s.id} onToggle={() => toggleRow(s.id)}
                      handle={<DragHandle what={what} />}
                      actions={<RemoveButton quiet what={what} onRemove={() => removeSection(s, index)} />}>
                      <SectionForm key={wanted?.n ?? 0} section={s} onChange={(patch) => setSection(s.id, patch)} pick={pick} initialEntry={wanted?.entry} onEntry={(entry) => reveal({ section: s.id, entry })} />
                    </AccordionRow>
                  </SortableRow>
                );
              })}
            </Sortable>
          </div>
          {resume.sections.length === 0 ? <p className="pt-4 text-muted">{t('No sections yet. Add the first one below.')}</p> : null}
          <div id="add-section" className="pt-4">
            <AddSection onAdd={(type, title) => setSections([...resume.sections, blankSection(type, title)])} />
          </div>
          </div>}
          </div>
        </div>

        <div className={cn('flex min-h-0 flex-col', pane === 'edit' && 'hidden tab:flex')}>
          {/* On the narrowest phones the count and fit button stack: room is kept for both, so nothing jumps when the count arrives */}
          <div className={cn('flex min-h-15 items-start gap-2 border-b xl:items-center border-rule bg-paper px-3 py-2 sm:px-4', pageHeight && !limit && 'max-[359px]:min-h-26')}>
            <div className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
            {pageHeight && pages !== null ? (
              <p title={t('Estimate. Save as PDF shows the exact pages.')} className={cn('rounded-lg px-3 py-1 text-sm font-semibold', pages > 2 ? 'bg-accent text-on-accent' : 'bg-tint text-ink')}>
                {pages > 2 ? t('About {n} pages: too long. Aim for one or two.', { n: pages }) : pages === 1 ? t('About 1 page') : t('About {n} pages', { n: pages })}
              </p>
            ) : null}
            {pageHeight && !limit && pages !== null && pages > 1 ? (
              <div className="flex flex-wrap gap-1">
                {pages > 2 ? <Button size="sm" className="max-sm:px-2" onClick={() => set({ style: { ...resume.style, pages: 2 } })}>{t('Fit to 2 pages')}</Button> : null}
                <Button size="sm" className="max-sm:px-2" onClick={() => set({ style: { ...resume.style, pages: 1 } })}>{t('Fit to 1 page')}</Button>
              </div>
            ) : null}
            {pageHeight ? null : <p className="min-w-0 text-sm text-muted">{t('Bold is a web layout; it prints as one tall page.')}</p>}
            </div>
              <div className="flex shrink-0 gap-1" role="group" aria-label={t('Preview size')}>
                {pageHeight ? <Button size="sm" title={t('Page view')} className="max-xl:min-w-11 max-xl:px-2" variant={pageView && !phone ? 'primary' : 'ghost'} aria-pressed={pageView && !phone} onClick={() => { setPageView(true); setPhone(false); }}><FileText /><span className="max-xl:sr-only">{t('Page view')}</span></Button> : null}
                {/* A paged CV has nothing to show in a "desktop" view on a small screen */}
                <Button size="sm" title={t('Desktop')} className={pageHeight ? 'max-lg:hidden max-xl:min-w-11 max-xl:px-2' : 'max-xl:min-w-11 max-xl:px-2'} variant={!phone && !(pageView && pageHeight) ? 'primary' : 'ghost'} aria-pressed={!phone && !(pageView && !!pageHeight)} onClick={() => { setPageView(false); setPhone(false); }}><Monitor /><span className="max-xl:sr-only">{t('Desktop')}</span></Button>
                <Button size="sm" title={t('Phone')} className="max-xl:min-w-11 max-xl:px-2" variant={phone ? 'primary' : 'ghost'} aria-pressed={phone} onClick={() => setPhone(true)}><Smartphone /><span className="max-xl:sr-only">{t('Phone')}</span></Button>
              </div>
          </div>
          <p className="bg-tint px-3 pt-2 text-center text-sm text-muted tab:hidden">{t('Tap or click any part of the CV to edit it.')}</p>
          {/* The gap above the sheet is padding here, so Preview's own measuring and scaling are untouched */}
          <div className={cn('flex min-h-0 flex-1 bg-tint', pageView && pageHeight && !phone && 'pt-2 tab:pt-4')}><Preview ref={preview} html={html} phone={phone} pageView={pageView} pageHeight={pageHeight} onMeasure={setPages} onPick={onPick} /></div>
        </div>
      </div>

      {/* Small screens: switch between the form and the preview from the bottom, within thumb reach */}
      <div className="flex items-stretch gap-2 border-t border-rule bg-paper px-3 pt-2 pb-safe tab:hidden">
        <Tabs variant="stack" label={t('Edit or preview')} value={pane} onChange={setPane} className="min-w-0 flex-1"
          items={[{ id: 'edit', label: t('Edit'), icon: PencilLine }, { id: 'preview', label: t('Preview'), icon: Eye }]} />
        {!quickStep && <Button className="h-auto max-w-[40%] flex-col gap-0.5 whitespace-normal px-3 text-center text-sm leading-tight" onClick={onReview}><ClipboardCheck />{t('Review')}</Button>}
      </div>
    </div>
  );
}

/** A one-line description of what a section holds, shown under its name while it is closed. */
function sectionSummary(s: Section, t: ReturnType<typeof useT>): string {
  const n = (k: number, one: string, many: string) => (k === 1 ? t(one, { n: k }) : t(many, { n: k }));
  const count = (k: number, one: string, many: string) => (k === 0 ? t('Empty') : n(k, one, many));
  if (s.type === 'timeline') return count(s.items.filter((i) => [i.title, i.org, i.body].some((x) => x.trim()) || i.bullets.some((b) => b.trim()) || i.points.length).length, '{n} entry', '{n} entries');
  if (s.type === 'tags') return count(s.groups.reduce((a, g) => a + g.items.length, 0), '{n} item', '{n} items');
  if (s.type === 'links') return count(s.items.filter((i) => i.name.trim() || i.url.trim()).length, '{n} item', '{n} items');
  if (s.type === 'levels') return count(s.items.filter((i) => i.name.trim()).length, '{n} item', '{n} items');
  if (s.type === 'gallery') return count(s.items.filter((i) => i.image || i.caption.trim()).length, '{n} picture', '{n} pictures');
  return (s.body || s.lead).trim().slice(0, 60) || t('Empty');
}
