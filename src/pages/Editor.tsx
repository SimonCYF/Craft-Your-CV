import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, ClipboardCheck, FileText, Loader2, Monitor, Plus, Printer, Smartphone } from 'lucide-react';
import type { Colors, LinkItem, PageLimit, Profile, Resume, Scale, Section, SectionType, StoredResume } from '@/model/types';
import { blankEntry, blankSection } from '@/model/normalize';
import { LAYOUT_CHOICES, SECTION_CHOICES } from '@/model/presets';
import { COLOUR_PRESETS, TEMPLATES, renderResume } from '@/render';
import { contrast } from '@/render/shared';
import { Tabs } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { BulletsEditor, DragHandle, EditRow, Field, Group, ImageField, ListEditor, RemoveButton, Sortable, SortableRow, moved } from '@/components/form';
import { DownloadMenu } from '@/components/DownloadMenu';
import { nextStep } from '@/lib/nextStep';
import { findExampleLeftovers, type Leftover } from '@/lib/exampleLeftovers';
import { Preview, type PreviewHandle } from '@/components/Preview';
import { useToast } from '@/lib/toast';
import { fitToPages } from '@/lib/fit';
import { downloadResume, readLogo, readPhoto, readPicture } from '@/lib/files';
import { cn } from '@/lib/utils';
import { COPY } from '@/copy';
import { LanguageSelect, LOCALES, retitle, useI18n, useT } from '@/i18n';
import type { SaveState } from '@/App';

type PickImage = (read: (file: File) => Promise<string>, then: (dataUrl: string) => void) => (file: File) => void;

interface Props {
  item: StoredResume;
  saveState: SaveState;
  onChange: (patch: Partial<Pick<StoredResume, 'name' | 'resume'>>) => void;
  onBack: () => void;
  onReview: () => void;
}

const PAGE_CHOICES: { id: PageLimit; name: string }[] = [{ id: 0, name: 'Auto' }, { id: 1, name: '1 page' }, { id: 2, name: '2 pages' }];
const SCALE_CHOICES: { id: Scale; name: string }[] = [{ id: 'small', name: 'Small' }, { id: 'normal', name: 'Normal' }, { id: 'large', name: 'Large' }, { id: 'xlarge', name: 'Extra large' }];
/** Printable height of one A4 page (px at 96 dpi, after the template's print margins). Bold prints as one tall web page, so it has none. */
const PAGE_HEIGHT: Record<StoredResume['resume']['style']['template'], number | null> = { classic: 1017, sidebar: 1081, bold: null };
const SAVE_TEXT: Record<SaveState, string> = { saved: 'Saved in this browser', saving: 'Saving…', failed: 'Not saved' };   // English keys; translated where shown
const DESIGN_KEY = 'cyv.designOpen';
/** Design starts open; the last choice is remembered. Storage can be blocked, so every access is guarded. */
const readDesignOpen = () => { try { return localStorage.getItem(DESIGN_KEY) !== '0'; } catch { return true; } };
const saveDesignOpen = (open: boolean) => { try { localStorage.setItem(DESIGN_KEY, open ? '1' : '0'); } catch { /* not remembered */ } };

export default function Editor({ item, saveState, onChange, onBack, onReview }: Props) {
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
  const [designOpen, setDesignOpen] = useState(readDesignOpen);
  const [open, setOpen] = useState({ details: false, sections: true });
  const hint = nextStep(resume);
  const goTo = (target: 'details' | 'sections') => {
    setOpen((o) => ({ ...o, [target]: true }));
    setPane('edit');
    requestAnimationFrame(() => document.getElementById('group-' + target)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
  };
  const download = () => { downloadResume(resume, item.name); say(t(COPY.downloadDone)); };
  /* Example text left in the CV: ask once before PDF or .html, never block */
  const [leftovers, setLeftovers] = useState<{ items: Leftover[]; go: () => void } | null>(null);
  const guard = (go: () => void) => {
    const items = findExampleLeftovers(resume, t);
    if (items.length) setLeftovers({ items, go }); else go();
  };
  const formats = [
    { id: 'pdf', label: t('Save as PDF'), icon: <Printer />, onSelect: () => guard(() => preview.current?.print()) },
    { id: 'html', label: t('Download .html'), icon: <FileText />, onSelect: () => guard(download) },
  ];

  const p = resume.profile;
  const c = resume.style.colors;
  /* Reads a picked picture, then hands the result on; tells the person if the file was not a picture */
  const pick: PickImage = (read, then) => async (file) => { try { then(await read(file)); } catch { say(t(COPY.photoFailed)); } };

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
          <Button size="sm" className="border-paper text-paper hover:bg-paper hover:text-ink" onClick={onReview}><ClipboardCheck />{t('Review')}</Button>
          <DownloadMenu formats={formats} />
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
          <p className="text-[15px] text-muted">{t('Open a group, then press Edit to fill it in. The preview updates as you type.')}</p>

          {hint ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-sm border-2 border-ink bg-tint p-3">
              <p className="min-w-0 flex-1 text-[15px]"><span className="font-bold">{t('Next step')}: </span>{t(hint.message, hint.params)}</p>
              <Button size="sm" onClick={() => goTo(hint.target)}>{t(hint.action)}</Button>
            </div>
          ) : null}

          <Group title={t('Design')} hint={t('Template, text size and colours')} open={designOpen} onOpenChange={(v) => { setDesignOpen(v); saveDesignOpen(v); }}>
            <EditRow title={t('Template, text size and colours')} summary={`${t(TEMPLATES.find((x) => x.id === resume.style.template)?.name ?? '')} · ${t(SCALE_CHOICES.find((x) => x.id === resume.style.scale)?.name ?? '')}`}>
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-[15px] font-bold">{t('Template')}</legend>
              {TEMPLATES.map((tp) => {
                const on = resume.style.template === tp.id;
                return (
                  <label key={tp.id} className={cn('flex cursor-pointer items-start gap-3 rounded-sm border p-3', on ? 'border-2 border-ink bg-tint' : 'border-muted')}>
                    <input type="radio" name="template" className="mt-1 size-5 accent-ink" checked={on} onChange={() => set({ style: { ...resume.style, template: tp.id } })} />
                    <span><span className="block font-bold">{t(tp.name)}</span><span className="block text-sm text-muted">{t(tp.description)}</span></span>
                  </label>
                );
              })}
            </fieldset>
            <fieldset>
              <legend className="mb-1 mt-2 text-[15px] font-bold">{t('Text size')}</legend>
              <div className="grid grid-cols-4 gap-1.5">
                {SCALE_CHOICES.map((sc) => {
                  const on = resume.style.scale === sc.id;
                  return (
                    <label key={sc.id} className={cn('flex min-h-11 cursor-pointer items-center justify-center rounded-sm border px-1 text-center text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3', on ? 'border-2 border-ink bg-ink text-paper' : 'border-muted hover:bg-tint')}>
                      <input type="radio" name="scale" className="sr-only" checked={on} onChange={() => set({ style: { ...resume.style, scale: sc.id } })} />
                      {t(sc.name)}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-1 mt-2 text-[15px] font-bold">{t('Page length')}</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {PAGE_CHOICES.map((pc) => {
                  const on = limit === pc.id;
                  return (
                    <label key={pc.id} className={cn('flex min-h-11 items-center justify-center rounded-sm border px-1 text-center text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3', !pageHeight ? 'cursor-not-allowed opacity-50' : 'cursor-pointer', on ? 'border-2 border-ink bg-ink text-paper' : 'border-muted hover:bg-tint')}>
                      <input type="radio" name="pages" className="sr-only" disabled={!pageHeight} checked={on} onChange={() => set({ style: { ...resume.style, pages: pc.id } })} />
                      {t(pc.name)}
                    </label>
                  );
                })}
              </div>
              <p className="mt-1 text-sm text-muted">
                {!pageHeight ? t('Bold is a web layout, so it has no pages to fit.')
                  : !limit ? t('Auto keeps your text size. Choose 1 or 2 pages to shrink the text until the PDF fits.')
                  : fitFailedShown ? t('Still too long at the smallest size. Shorten some text, or choose 2 pages.')
                  : resume.style.fit < 1 ? t('Text shrunk to {n}% so it fits.', { n: Math.round(resume.style.fit * 100) })
                  : t('Fits without shrinking the text.')}
              </p>
            </fieldset>
            <p className="mt-2 text-[15px] font-bold">{t('Colours: start from a combination')}</p>
            <div className="grid grid-cols-2 gap-2">
              {COLOUR_PRESETS.map((preset) => (
                <button key={preset.label} type="button" onClick={() => setColors({ main: preset.main, accent: preset.accent, soft: preset.soft })}
                  className="flex min-h-12 items-center gap-2.5 rounded-sm border border-muted bg-paper px-2.5 py-1.5 text-left text-sm font-semibold hover:border-ink hover:bg-tint">
                  <span className="flex h-7 w-11 shrink-0 overflow-hidden rounded-sm border border-ink" aria-hidden="true">
                    <i className="flex-1" style={{ background: preset.main }} /><i className="flex-1" style={{ background: preset.accent }} /><i className="flex-1" style={{ background: preset.soft }} />
                  </span>
                  {t(preset.label)}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[15px] font-bold">{t('Or pick your own')}</p>
            <ColourPicker label={t('Main colour')} hint={t('The large coloured areas and the headings.')} value={c.main} onChange={(main) => setColors({ main })} />
            <ColourPicker label={t('Highlight colour')} hint={t('Buttons, underlines and small accents.')} value={c.accent} onChange={(accent) => setColors({ accent })} />
            <ColourPicker label={t('Soft background')} hint={t('Lightly tinted areas behind the content.')} value={c.soft} onChange={(soft) => setColors({ soft })} />
            {contrast(c.accent, c.main) < 3 ? <p role="status" className="rounded-sm border-2 border-ink p-2.5 text-[15px] font-semibold">{t(COPY.lowContrast)}</p> : null}
            <div className="grid gap-1">
              <Label htmlFor="resume-lang">{t('Language of the downloaded resume')}</Label>
              <p className="text-sm text-muted">{t('Sets the fixed words in the file, such as “Contact” and “Save as PDF”. Your own text stays as you typed it.')}</p>
              <select id="resume-lang" value={resume.style.lang} onChange={(e) => set({ style: { ...resume.style, lang: e.target.value } })} className="min-h-11 w-full rounded-sm border border-muted bg-paper px-3 text-base">
                {LOCALES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <p className="text-sm text-muted">{t('Text switches between dark and white by itself so it stays readable.')}</p>
            </EditRow>
          </Group>

          <Group anchor="group-details" title={t('Your details')} hint={t('Name, contact, photo, links')} open={open.details} onOpenChange={(v) => setOpen((o) => ({ ...o, details: v }))}>
            <EditRow title={t('Name and contact')} summary={[p.fullName, p.title].filter(Boolean).join(' · ') || t('Not filled in yet')}>
            <Field label={t('Full name')} placeholder={t('Your first and last name')} value={p.fullName} onChange={(fullName) => setProfile({ fullName })} />
            <Field label={t('Job title')} hint={t('Short. For example: Graphic Designer.')} value={p.title} onChange={(title) => setProfile({ title })} />
            <Field label={t('Line under your name')} placeholder={t('Optional. Replaces the job title under your name.')} value={p.headline} onChange={(headline) => setProfile({ headline })} />
            <Field label={t('One or two sentences about you')} multiline placeholder={t('Say what you do and who you do it for, in one or two sentences.')} value={p.summary} onChange={(summary) => setProfile({ summary })} />
            <Field label={t('City, country')} placeholder="Kuala Lumpur, Malaysia" value={p.location} onChange={(location) => setProfile({ location })} />
            <Field label={t('Email')} placeholder="name@email.com" type="email" value={p.email} onChange={(email) => setProfile({ email })} />
            <Field label={t('Phone (optional)')} type="tel" value={p.phone} onChange={(phone) => setProfile({ phone })} />
            <Field label={t('Small text at the bottom (optional)')} value={p.footerNote} onChange={(footerNote) => setProfile({ footerNote })} />
            </EditRow>
            <EditRow title={t('Photo (optional)')} summary={p.photo ? t('Added') : t('None')}>
            <ImageField label={t('Your picture')} shape="portrait" value={p.photo}
              hint={t('A head-and-shoulders portrait works best. It is cropped to 4:5 and stored inside the resume file. The resume looks fine without one.')}
              onPick={pick(readPhoto, (photo) => setProfile({ photo }))} onRemove={() => setProfile({ photo: '' })} />
            </EditRow>
            <EditRow title={t('Links (GitHub, LinkedIn, portfolio)')} summary={p.links.length ? t('{n} links', { n: p.links.length }) : t('None')}>
            <ListEditor<LinkItem> items={p.links} onChange={(links) => setProfile({ links })} noun="link" label={(l) => l.label} blank={() => ({ label: '', url: '' })}>
              {(l, s) => (<>
                <Field label={t('Name')} value={l.label} onChange={(label) => s({ label })} />
                <Field label={t('Web address')} type="url" hint={t('Paste the full address, starting with https://')} value={l.url} onChange={(url) => s({ url })} />
              </>)}
            </ListEditor>
            </EditRow>
            <EditRow title={t('QR code (optional)')} summary={p.qrUrl ? p.qrUrl : t('None')}>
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
            </EditRow>
          </Group>

          <Group anchor="group-sections" title={t('Sections')} hint={t('Experience, education, skills and more. Drag the handle to reorder.')} count={resume.sections.length} open={open.sections} onOpenChange={(v) => setOpen((o) => ({ ...o, sections: v }))}>
            {resume.sections.length === 0 ? <p className="py-4 text-muted">{t('No sections yet. Add the first one below.')}</p> : null}
            <Sortable ids={resume.sections.map((s) => s.id)} onMove={(from, to) => setSections(moved(resume.sections, from, to))}>
              {resume.sections.map((s, index) => (
                <SortableRow key={s.id} id={s.id}>
                  <EditRow title={s.title || t('Untitled section')} summary={sectionSummary(s, t)}
                    handle={<DragHandle what={t('{title} section', { title: s.title || t('untitled') })} />}
                    actions={<RemoveButton what={t('{title} section', { title: s.title || t('untitled') })}
                      onRemove={() => removeSection(s, index)} />}>
                    <SectionForm section={s} onChange={(patch) => setSection(s.id, patch)} pick={pick} />
                  </EditRow>
                </SortableRow>
              ))}
            </Sortable>
            <div className="pt-3">
              <AddSection onAdd={(type, title) => setSections([...resume.sections, blankSection(type, title)])} />
            </div>
          </Group>
        </div>


        <div className={cn('flex min-h-0 flex-col', pane === 'edit' && 'hidden lg:flex')}>
          <fieldset className="flex items-center gap-2 border-b border-rule bg-paper px-4 py-1.5">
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
          </fieldset>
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
  if (s.type === 'timeline') return n(s.items.length, '{n} entry', '{n} entries');
  if (s.type === 'tags') return n(s.groups.reduce((a, g) => a + g.items.length, 0), '{n} item', '{n} items');
  if (s.type === 'links') return n(s.items.length, '{n} item', '{n} items');
  if (s.type === 'levels') return n(s.items.length, '{n} item', '{n} items');
  if (s.type === 'gallery') return n(s.items.length, '{n} picture', '{n} pictures');
  return (s.body || s.lead).trim().slice(0, 60) || t('Empty');
}

function ColourPicker({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (v: string) => void }) {
  const id = 'colour-' + label.replace(/\s+/g, '-').toLowerCase();
  return (
    <div className="grid grid-cols-[56px_1fr] items-center gap-x-3">
      <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value)} className="row-span-2 h-12 w-14 cursor-pointer rounded-sm border border-muted bg-paper p-0.5" />
      <Label htmlFor={id}>{label}</Label>
      <p className="text-sm text-muted">{hint}</p>
    </div>
  );
}

function AddSection({ onAdd }: { onAdd: (type: SectionType, title: string) => void }) {
  const t = useT();
  const [name, setName] = useState('');
  const [layout, setLayout] = useState<SectionType>('timeline');
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="primary"><Plus />{t('Add section')}</Button></DialogTrigger>
      <DialogContent title={t('Add a section')} description={t('Pick a ready-made one, or make your own at the bottom. Everything can be renamed afterwards.')}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {SECTION_CHOICES.map((choice) => (
            <li key={choice.title}>
              <DialogClose asChild>
                <button type="button" onClick={() => onAdd(choice.type, t(choice.title))} className="h-full w-full rounded-sm border border-muted p-3 text-left hover:border-ink hover:bg-tint">
                  <span className="block font-bold">{t(choice.title)}</span>
                  <span className="block text-sm text-muted">{t(choice.hint)}</span>
                </button>
              </DialogClose>
            </li>
          ))}
        </ul>
        <form className="mt-5 grid gap-3 border-t-[3px] border-ink pt-4" onSubmit={(e) => e.preventDefault()}>
          <h3 className="text-lg font-semibold">{t('Custom section')}</h3>
          <Field label={t('Section name')} hint={t('Anything you like: Publications, Hobbies, Military service…')} value={name} onChange={setName} />
          <div className="grid gap-1">
            <Label htmlFor="custom-layout">{t('How it is laid out')}</Label>
            <select id="custom-layout" value={layout} onChange={(e) => setLayout(e.target.value as SectionType)} className="min-h-11 w-full rounded-sm border border-muted bg-paper px-3 text-base">
              {LAYOUT_CHOICES.map((l) => <option key={l.type} value={l.type}>{t(l.name)}: {t(l.hint)}</option>)}
            </select>
          </div>
          <div>
            <DialogClose asChild>
              <Button variant="primary" type="submit" disabled={!name.trim()} onClick={() => { onAdd(layout, name.trim()); setName(''); }}><Plus />{t('Add custom section')}</Button>
            </DialogClose>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SectionForm({ section: s, onChange, pick }: { section: Section; onChange: (patch: Partial<Section>) => void; pick: PickImage }) {
  const t = useT();
  const common = (<>
    <Field label={t('Section title')} value={s.title} onChange={(title) => onChange({ title })} />
    <Field label={t('Small note under the title (optional)')} value={s.note} onChange={(note) => onChange({ note })} />
  </>);
  if (s.type === 'text') {
    return (<>
      {common}
      <Field label={t('Headline')} placeholder={t('Say what kind of work you do in one line.')} value={s.lead} onChange={(lead) => onChange({ lead })} />
      <Field label={t('Paragraph')} multiline rows={4} placeholder={t('Then add two or three sentences: the problems you like, the tools you reach for, and what you are looking for next.')} value={s.body} onChange={(body) => onChange({ body })} />
      <p className="text-[15px] font-bold">{t('Quick facts')}</p>
      <ListEditor items={s.facts} onChange={(facts) => onChange({ facts })} noun="fact" label={(f) => f.label} blank={() => ({ label: '', value: '' })}>
        {(f, set) => (<>
          <Field label={t('Label')} hint={t('For example: Based in, Now, Languages.')} value={f.label} onChange={(label) => set({ label })} />
          <Field label={t('Text')} value={f.value} onChange={(value) => set({ value })} />
        </>)}
      </ListEditor>
    </>);
  }
  if (s.type === 'timeline') {
    return (<>
      {common}
      <ListEditor items={s.items} onChange={(items) => onChange({ items })} noun="entry" label={(i) => [i.title, i.org].filter(Boolean).join(', ')}
        blank={blankEntry}>
        {(i, set) => (<>
          <Field label={t('Title')} hint={t('Job title or qualification.')} placeholder={t('Software Engineer')} value={i.title} onChange={(title) => set({ title })} />
          <Field label={t('Organisation')} hint={t('Company, school, club or society.')} placeholder={t('Company or school name')} value={i.org} onChange={(org) => set({ org })} />
          <ImageField label={t('Organisation icon (optional)')} hint={t('A small logo shown beside the title.')} value={i.logo} onPick={pick(readLogo, (logo) => set({ logo }))} onRemove={() => set({ logo: '' })} />
          <Field label={t('Dates')} hint={t('For example: Apr 2024 – Present.')} placeholder="2023 – Present" value={i.when} onChange={(when) => set({ when })} />
          <Field label={t('Place (optional)')} placeholder="Kuala Lumpur" value={i.where} onChange={(where) => set({ where })} />
          <Field label={t('Short description (optional)')} multiline placeholder={t('Result or one notable thing (optional).')} value={i.body} onChange={(body) => set({ body })} />
          <BulletsEditor label={t('Bullet points')} hint={t('One short line each. Press Enter for the next one. Drag to reorder.')} placeholder={t('Start each bullet with what you did.')} items={i.bullets} onChange={(bullets) => set({ bullets })} />
          <p className="text-[15px] font-bold">{t('Projects (optional)')}</p>
          <ListEditor items={i.points} onChange={(points) => set({ points })} noun="project" label={(pt) => pt.title} blank={() => ({ title: '', desc: '', stack: '', bullets: [] as string[] })}>
            {(pt, setPt) => (<>
              <Field label={t('Title')} placeholder={t('Customer portal')} value={pt.title} onChange={(title) => setPt({ title })} />
              <Field label={t('What it was, your part, the result')} multiline rows={4} hint={t('One to three sentences. Numbers help: team size, users, time saved.')} placeholder={t('What it was, your part in it, and the result.')} value={pt.desc} onChange={(desc) => setPt({ desc })} />
              <BulletsEditor label={t('Bullet points (optional)')} placeholder={t('Start each bullet with what you did.')} items={pt.bullets} onChange={(bullets) => setPt({ bullets })} />
              <Field label={t('Tools used (optional)')} hint={t('For example: Java · Quarkus · PostgreSQL')} placeholder="Java · React · PostgreSQL" value={pt.stack} onChange={(stack) => setPt({ stack })} />
            </>)}
          </ListEditor>
        </>)}
      </ListEditor>
    </>);
  }
  if (s.type === 'tags') {
    return (<>
      {common}
      <ListEditor items={s.groups} onChange={(groups) => onChange({ groups })} noun="group" label={(g) => g.name} blank={() => ({ name: '', items: [] as string[] })}>
        {(g, set) => (<>
          <Field label={t('Group name')} placeholder={t('Back end')} value={g.name} onChange={(name) => set({ name })} />
          <TagsField value={g.items} onChange={(items) => set({ items })} />
        </>)}
      </ListEditor>
    </>);
  }
  if (s.type === 'levels') {
    return (<>
      {common}
      <ListEditor items={s.items} onChange={(items) => onChange({ items })} noun="item" label={(i) => [i.name, i.label].filter(Boolean).join(', ')} blank={() => ({ name: '', label: '', level: 0 })}>
        {(i, set) => (<>
          <Field label={t('Name')} hint={t('For example: English.')} value={i.name} onChange={(name) => set({ name })} />
          <Field label={t('Level in words (optional)')} hint={t('For example: Native, Fluent, Conversational, Basic.')} value={i.label} onChange={(label) => set({ label })} />
          <fieldset>
            <legend className="mb-1 text-[15px] font-semibold">{t('Level shown as dots')}</legend>
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <label key={n} className={cn('flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-sm border px-2 text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3', i.level === n ? 'border-2 border-ink bg-ink text-paper' : 'border-muted hover:bg-tint')}>
                  <input type="radio" className="sr-only" checked={i.level === n} onChange={() => set({ level: n })} />
                  {n === 0 ? t('None') : n}
                </label>
              ))}
            </div>
          </fieldset>
        </>)}
      </ListEditor>
    </>);
  }
  if (s.type === 'gallery') {
    return (<>
      {common}
      <ListEditor items={s.items} onChange={(items) => onChange({ items })} noun="picture" label={(i) => i.caption || (i.image ? t('Picture') : '')} blank={() => ({ image: '', caption: '' })}>
        {(i, set) => (<>
          <ImageField label={t('Picture')} shape="wide" hint={t('JPG or PNG. Large pictures are shrunk to fit.')} value={i.image} onPick={pick(readPicture, (image) => set({ image }))} onRemove={() => set({ image: '' })} />
          <Field label={t('Caption (optional)')} hint={t('Also read aloud by screen readers, so say what the picture shows.')} value={i.caption} onChange={(caption) => set({ caption })} />
        </>)}
      </ListEditor>
    </>);
  }
  return (<>
    {common}
    <ListEditor items={s.items} onChange={(items) => onChange({ items })} noun="item" label={(i) => i.name} blank={() => ({ name: '', url: '', meta: '', desc: '' })}>
      {(i, set) => (<>
        <Field label={t('Name')} placeholder={t('Name of the certificate, award or project')} value={i.name} onChange={(name) => set({ name })} />
        <Field label={t('Link (optional)')} placeholder="https://" type="url" value={i.url} onChange={(url) => set({ url })} />
        <Field label={t('Small note (optional)')} hint={t("Shown on the right. For example: a year, an expiry date, or a person's role.")} value={i.meta} onChange={(meta) => set({ meta })} />
        <Field label={t('Description (optional)')} hint={t('For a reference: how you know them and how to reach them.')} multiline value={i.desc} onChange={(desc) => set({ desc })} />
      </>)}
    </ListEditor>
  </>);
}

/** Skills typed as one comma-separated line. Keeps what you typed (including a trailing comma) while you are typing. */
function TagsField({ value, onChange }: { value: string[]; onChange: (items: string[]) => void }) {
  const t = useT();
  const [text, setText] = useState(value.join(', '));
  return (
    <Field label={t('Items')} multiline hint={t('Separate each one with a comma.')} placeholder="Java, Spring Boot, Node.js" value={text}
      onChange={(v) => { setText(v); onChange(v.split(',').map((x) => x.trim()).filter(Boolean)); }} />
  );
}
