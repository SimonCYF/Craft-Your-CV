import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, ClipboardCheck, FileText, Loader2, Monitor, Printer, Smartphone } from 'lucide-react';
import type { Colors, LinkItem, Profile, QuickStep, Resume, Section, StoredResume } from '@/model/types';
import { blankSection } from '@/model/normalize';
import { TEMPLATES, renderResume } from '@/render';
import { Tabs } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { AccordionRow, DragHandle, Disclosure, Field, ImageField, ListEditor, RemoveButton, Sortable, SortableRow, moved } from '@/components/form';
import { DownloadMenu } from '@/components/DownloadMenu';
import { nextStep } from '@/lib/nextStep';
import { findExampleLeftovers, type Leftover } from '@/lib/exampleLeftovers';
import { Preview, type PreviewHandle } from '@/components/Preview';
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
const MORE_KEY = 'cyv.moreOpen';
const LOOK_KEY = 'cyv.lookOpen';
const QUICK_STEPS: QuickStep[] = ['Your details', 'Experience', 'Education', 'Skills'];
/** Disclosures start closed; the last choice is remembered. Storage can be blocked, so every access is guarded. */
const readOpen = (key: string) => { try { return localStorage.getItem(key) === '1'; } catch { return false; } };
const saveOpen = (key: string, open: boolean) => { try { localStorage.setItem(key, open ? '1' : '0'); } catch { /* not remembered */ } };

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
  const [moreOpen, setMoreOpen] = useState(() => readOpen(MORE_KEY));
  const [lookOpen, setLookOpen] = useState(() => readOpen(LOOK_KEY));
  const [openSection, setOpenSection] = useState(initialSection ?? null);   // one at a time
  const quickStep = initialSection ? null : item.quickStep ?? null;
  const quickHeading = useRef<HTMLHeadingElement>(null);
  const quickIndex = quickStep ? QUICK_STEPS.indexOf(quickStep) : -1;
  const quickSection = resume.sections.find((s) =>
    retitle(s.title, 'en') === quickStep && s.type === (quickStep === 'Skills' ? 'tags' : 'timeline'),
  );
  const changeQuickStep = (step: QuickStep) => {
    onChange({ quickStep: step });
    setPane('edit');
    requestAnimationFrame(() => quickHeading.current?.focus());
  };
  const hint = nextStep(resume);
  /* Smooth scrolling is skipped on purpose: 'auto' respects people who ask for less motion and never fights the accordion */
  const scrollTo = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView?.({ behavior: 'auto', block: 'start' }));
  useEffect(() => {
    if (initialSection) scrollTo('section-' + initialSection);
  }, [initialSection]);
  const toggleSection = (id: string) => {
    const next = openSection === id ? null : id;
    setOpenSection(next);
    if (next) scrollTo('section-' + id);
  };
  const goTo = (target: 'details' | 'sections') => {
    setPane('edit');
    if (target === 'details') {
      if (hint?.id === 'summary') { setMoreOpen(true); saveOpen(MORE_KEY, true); scrollTo('group-more'); } else scrollTo('group-details');
      return;
    }
    const secs = resume.sections;
    const bare = secs.find((s) => s.type === 'timeline' && s.items.some((i) => (i.title.trim() || i.org.trim()) && !i.bullets.some((b) => b.trim()) && !i.body.trim() && !i.points.length));
    const wanted = hint?.id === 'bullets' ? bare : hint?.id === 'skills' ? secs.find((s) => s.type === 'tags') : undefined;
    const pickSection = wanted ?? secs.find((s) => sectionSummary(s, t) === t('Empty'));
    if (pickSection) { setOpenSection(pickSection.id); scrollTo('section-' + pickSection.id); } else scrollTo('group-sections');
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
  /* Reads a picked picture, then hands the result on; tells the person if the file was not a picture */
  const pick: PickImage = (read, then) => async (file) => { try { then(await read(file)); } catch { say(t(COPY.photoFailed)); } };
  const contactFields = (<>
    <Field label={t('Full name')} placeholder={t('Your first and last name')} value={p.fullName} onChange={(fullName) => setProfile({ fullName })} />
    {!quickStep && <Field label={t('Job title')} hint={t('Short. For example: Graphic Designer.')} value={p.title} onChange={(title) => setProfile({ title })} />}
    <Field label={t('Email')} placeholder="name@email.com" type="email" value={p.email} onChange={(email) => setProfile({ email })} />
    <Field label={t('Phone (optional)')} type="tel" value={p.phone} onChange={(phone) => setProfile({ phone })} />
    <Field label={t('City, country')} placeholder="Kuala Lumpur, Malaysia" value={p.location} onChange={(location) => setProfile({ location })} />
  </>);

  return (
    <div className="flex h-dvh flex-col bg-tint">
      <header className="on-ink flex flex-wrap items-center gap-x-3 gap-y-2 bg-ink px-3 py-2 text-paper sm:px-5">
        <Button variant="ghost" size="sm" className="text-paper hover:bg-ink-hover" onClick={onBack}><ArrowLeft />{t('My resumes')}</Button>
        <div className="flex min-w-40 flex-1 items-center gap-2">
          <label htmlFor="resume-name" className="sr-only">{t('Name of this resume (only you see it)')}</label>
          <Input id="resume-name" value={item.name} onChange={(e) => onChange({ name: e.target.value })} className="max-w-72 border-ink-hover bg-ink-hover font-bold text-paper" />
          <p role="status" className={cn('flex shrink-0 items-center gap-1.5 text-sm', saveState === 'failed' ? 'font-bold text-accent' : 'text-on-ink-muted')}>
            {saveState === 'saved' ? <Check className="size-4" aria-hidden /> : saveState === 'saving' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
            <span className={saveState === 'failed' ? undefined : 'sr-only sm:not-sr-only'}>{t(SAVE_TEXT[saveState])}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LanguageSelect className="min-h-10 pointer-coarse:min-h-11 rounded-sm border border-ink-hover bg-ink-hover px-2 text-sm font-semibold text-paper" />
          {quickStep ? (
            <Button size="sm" variant="accent" className="border-accent" onClick={print}><Printer />{t('Save as PDF')}</Button>
          ) : <>
            <Button size="sm" className="border-paper text-paper hover:bg-paper hover:text-ink" onClick={onReview}><ClipboardCheck />{t('Review')}</Button>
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
        <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-ink bg-accent px-3 py-2 font-semibold text-on-accent sm:px-5">
          <p className="min-w-0 flex-1">{t('Your latest changes are not saved in this browser. Download a copy now so you do not lose your work.')}</p>
          <Button size="sm" variant="primary" onClick={download}>{t('Download a copy')}</Button>
        </div>
      ) : null}

      {/* Small screens: switch between the form and the preview */}
      <Tabs variant="underline" label={t('Edit or preview')} value={pane} onChange={setPane} className="lg:hidden"
        items={[{ id: 'edit', label: t('Edit') }, { id: 'preview', label: t('Preview') }]} />

      <div className="grid min-h-0 flex-1 lg:grid-cols-[440px_minmax(0,1fr)]">
        <div className={cn('min-h-0 overflow-y-auto border-r-2 border-ink bg-paper px-4 pb-16 pt-4', pane === 'preview' && 'hidden lg:block')}>
          {quickStep ? (
            <>
              <nav aria-label={t('Build your resume')} className="flex flex-wrap gap-1.5">
                {QUICK_STEPS.map((step) => (
                  <Button key={step} size="sm" variant={step === quickStep ? 'primary' : 'ghost'} aria-current={step === quickStep ? 'step' : undefined} onClick={() => changeQuickStep(step)}>
                    {t(step)}
                  </Button>
                ))}
              </nav>
              <section className="mt-3 grid gap-3 rounded-sm border-2 border-ink p-3">
                <h2 ref={quickHeading} tabIndex={-1} className="text-lg font-semibold">{t(quickStep)}</h2>
                {quickStep === 'Your details' ? contactFields : (
                  <>
                    {quickStep === 'Experience' && <p className="text-sm text-muted">{t('Start with your most recent job, internship, volunteer role or project.')}</p>}
                    {quickStep === 'Education' && <p className="text-sm text-muted">{t('Add a qualification if it helps your application, or move on to Skills.')}</p>}
                    {quickSection ? (
                      <SectionForm key={quickSection.id} section={quickSection} onChange={(patch) => setSection(quickSection.id, patch)} pick={pick} quick={quickStep} />
                    ) : (
                      <Button size="sm" onClick={() => setSections([...resume.sections, blankSection(quickStep === 'Skills' ? 'tags' : 'timeline', t(quickStep))])}>{t('Add section')}</Button>
                    )}
                  </>
                )}
              </section>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {quickIndex > 0 && <Button size="sm" onClick={() => changeQuickStep(QUICK_STEPS[quickIndex - 1])}>{t('Back')}</Button>}
                {quickIndex < QUICK_STEPS.length - 1 ? <Button size="sm" variant="primary" onClick={() => changeQuickStep(QUICK_STEPS[quickIndex + 1])}>{t('Next')}</Button> : (
                  <Button size="sm" onClick={onReview}>{t('Review')}</Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => {
                  onChange({ quickStep: null });
                  goTo(quickStep === 'Your details' ? 'details' : 'sections');
                }}>{t('Open full editor')}</Button>
              </div>
            </>
          ) : <>
          <p className="text-[15px] text-muted">{t('Fill in your details, then open a section to edit it. The preview updates as you type.')}</p>

          {hint ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-sm border-2 border-ink bg-tint p-3">
              <p className="min-w-0 flex-1 text-[15px]"><span className="font-bold">{t('Next step')}: </span>{t(hint.message, hint.params)}</p>
              <Button size="sm" onClick={() => goTo(hint.target)}>{t(hint.action)}</Button>
            </div>
          ) : null}

          <Disclosure alwaysOpen anchor="group-details" title={t('Your details')}>
            <div className="grid grid-cols-1 gap-3.5 pt-2">
              {contactFields}
            </div>
          </Disclosure>

          <Disclosure anchor="group-more" title={t('Add more details')} summary={moreSummary(p, t)} open={moreOpen} onOpenChange={(v) => { setMoreOpen(v); saveOpen(MORE_KEY, v); }}>
            <div className="grid grid-cols-1 gap-3.5 pt-3">
              <Field label={t('Line under your name')} placeholder={t('Optional. Replaces the job title under your name.')} value={p.headline} onChange={(headline) => setProfile({ headline })} />
              <Field label={t('One or two sentences about you')} multiline placeholder={t('Say what you do and who you do it for, in one or two sentences.')} value={p.summary} onChange={(summary) => setProfile({ summary })} />
              <Field label={t('Small text at the bottom (optional)')} value={p.footerNote} onChange={(footerNote) => setProfile({ footerNote })} />
              <h3 className="border-t border-rule pt-3 text-base font-bold">{t('Photo (optional)')}</h3>
              <ImageField label={t('Your picture')} shape="portrait" value={p.photo}
                hint={t('A head-and-shoulders portrait works best. It is cropped to 4:5 and stored inside the resume file. The resume looks fine without one.')}
                onPick={pick(readPhoto, (photo) => setProfile({ photo }))} onRemove={() => setProfile({ photo: '' })} />
              <h3 className="border-t border-rule pt-3 text-base font-bold">{t('Links (GitHub, LinkedIn, portfolio)')}</h3>
              <ListEditor<LinkItem> items={p.links} onChange={(links) => setProfile({ links })} noun="link" label={(l) => l.label} blank={() => ({ label: '', url: '' })}>
                {(l, s) => (<>
                  <Field label={t('Name')} value={l.label} onChange={(label) => s({ label })} />
                  <Field label={t('Web address')} type="url" hint={t('Paste the full address, starting with https://')} value={l.url} onChange={(url) => s({ url })} />
                </>)}
              </ListEditor>
              <h3 className="border-t border-rule pt-3 text-base font-bold">{t('QR code (optional)')}</h3>
              <Field label={t('Web address the code opens')} type="url" hint={t('People scan it with their phone camera. Handy on a printed resume. Leave empty for no code.')} value={p.qrUrl} onChange={(qrUrl) => setProfile({ qrUrl })} />
              {p.links.filter((l) => l.label && l.url).length ? (
                <div className="flex flex-wrap gap-2">
                  {p.links.filter((l) => l.label && l.url).map((l, i) => (
                    <Button key={i} size="sm" onClick={() => setProfile({ qrUrl: l.url, qrLabel: p.qrLabel || t('Scan for my {label}', { label: l.label }) })}>{t('Use my {label}', { label: l.label })}</Button>
                  ))}
                </div>
              ) : null}
              <Field label={t('Text beside the code')} hint={t('For example: Scan for my LinkedIn.')} value={p.qrLabel} onChange={(qrLabel) => setProfile({ qrLabel })} />
              {p.qrUrl.length > 300 ? <p role="status" className="rounded-sm border-2 border-ink p-2.5 text-[15px] font-semibold">{t(COPY.qrTooLong)}</p> : null}
            </div>
          </Disclosure>

          <section id="group-sections" className="mt-3 scroll-mt-3 rounded-sm border-2 border-ink bg-paper px-3 pb-3">
            <h2 className="pt-3 text-lg font-semibold">{t('Sections')}</h2>
            <p className="text-sm text-muted">{t('Open one to fill it in. Drag the handle to reorder.')}</p>
            {resume.sections.length === 0 ? <p className="py-4 text-muted">{t('No sections yet. Add the first one below.')}</p> : null}
            <div className="mt-1">
              <Sortable ids={resume.sections.map((s) => s.id)} onMove={(from, to) => setSections(moved(resume.sections, from, to))}>
                {resume.sections.map((s, index) => {
                  const what = t('{title} section', { title: s.title || t('untitled') });
                  return (
                    <SortableRow key={s.id} id={s.id}>
                      <AccordionRow id={'section-' + s.id} title={s.title || t('Untitled section')} status={sectionSummary(s, t)} open={openSection === s.id} onToggle={() => toggleSection(s.id)}
                        handle={<DragHandle what={what} />}
                        actions={<RemoveButton quiet what={what} onRemove={() => removeSection(s, index)} />}>
                        <SectionForm section={s} onChange={(patch) => setSection(s.id, patch)} pick={pick} initialEntry={s.id === initialSection ? initialEntry : undefined} />
                      </AccordionRow>
                    </SortableRow>
                  );
                })}
              </Sortable>
            </div>
            <div className="pt-3">
              <AddSection onAdd={(type, title) => setSections([...resume.sections, blankSection(type, title)])} />
            </div>
          </section>

          <Disclosure anchor="group-look" title={t('Customise look')} summary={t('Text size, page length, colours')} open={lookOpen} onOpenChange={(v) => { setLookOpen(v); saveOpen(LOOK_KEY, v); }}>
            <LookControls resume={resume} set={set} setColors={setColors} pageHeight={pageHeight} fitFailed={fitFailedShown} />
          </Disclosure>
          </>}
        </div>

        <div className={cn('flex min-h-0 flex-col', pane === 'edit' && 'hidden lg:flex')}>
          {!quickStep && <fieldset className="flex items-center gap-2 border-b border-rule bg-paper px-4 py-1.5">
            <legend className="sr-only">{t('Template')}</legend>
            <span className="text-sm font-bold" aria-hidden>{t('Template')}</span>
            <div className="grid flex-1 grid-cols-3 gap-1 sm:max-w-md">
              {TEMPLATES.map((tp) => {
                const on = resume.style.template === tp.id;
                return (
                  <label key={tp.id} className={cn('flex min-h-10 pointer-coarse:min-h-11 cursor-pointer items-center justify-center rounded-sm border px-2 text-center text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3', on ? 'border-2 border-ink bg-ink text-paper' : 'border-muted hover:bg-tint')}>
                    <input type="radio" name="template-quick" className="sr-only" checked={on} onChange={() => set({ style: { ...latest.get().style, template: tp.id } })} />
                    {t(tp.name)}
                  </label>
                );
              })}
            </div>
          </fieldset>}
          <div className="hidden items-center justify-between gap-3 border-b border-rule bg-paper px-4 py-1.5 lg:flex">
            <p className="text-sm text-muted">
              {pageHeight && pages !== null ? (
                <span className={cn('mr-2 rounded-sm border px-1.5 py-0.5 font-bold', pages > 2 ? 'border-ink bg-accent text-on-accent' : 'border-rule bg-tint text-ink')}>
                  {pages > 2 ? t('About {n} pages: too long. Aim for one or two.', { n: pages }) : pages === 1 ? t('About 1 page') : t('About {n} pages', { n: pages })}
                </span>
              ) : null}
              {pageHeight && !limit && pages !== null && pages > 1 ? (
                <span className="mr-2 inline-flex gap-1">
                  {pages > 2 ? <Button size="sm" onClick={() => set({ style: { ...resume.style, pages: 2 } })}>{t('Fit to 2 pages')}</Button> : null}
                  <Button size="sm" onClick={() => set({ style: { ...resume.style, pages: 1 } })}>{t('Fit to 1 page')}</Button>
                </span>
              ) : null}
              {pageHeight ? t('Estimate. Save as PDF shows the exact pages.') : t('Bold is a web layout; it prints as one tall page.')}
            </p>
            <div className="flex gap-1" role="group" aria-label={t('Preview size')}>
              {pageHeight ? <Button size="sm" variant={pageView && !phone ? 'primary' : 'ghost'} aria-pressed={pageView && !phone} onClick={() => { setPageView(true); setPhone(false); }}><FileText />{t('Page view')}</Button> : null}
              <Button size="sm" variant={!phone && !(pageView && pageHeight) ? 'primary' : 'ghost'} aria-pressed={!phone && !(pageView && !!pageHeight)} onClick={() => { setPageView(false); setPhone(false); }}><Monitor />{t('Desktop')}</Button>
              <Button size="sm" variant={phone ? 'primary' : 'ghost'} aria-pressed={phone} onClick={() => setPhone(true)}><Smartphone />{t('Phone')}</Button>
            </div>
          </div>
          <div className={cn('flex min-h-0 flex-1 justify-center', pageView && pageHeight && !phone && 'bg-tint')}><Preview ref={preview} html={html} phone={phone} pageView={pageView} pageHeight={pageHeight} onMeasure={setPages} /></div>
        </div>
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

/** What the "Add more details" block already holds, in one line, so a closed block still tells you it is filled. */
function moreSummary(p: Profile, t: ReturnType<typeof useT>): string {
  const parts = [
    p.photo ? t('Photo') : '',
    p.links.length ? (p.links.length === 1 ? t('{n} link', { n: 1 }) : t('{n} links', { n: p.links.length })) : '',
    p.qrUrl ? t('QR code') : '',
    p.headline.trim() || p.summary.trim() ? t('About you') : '',
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : t('Photo, links, QR code, summary');
}
