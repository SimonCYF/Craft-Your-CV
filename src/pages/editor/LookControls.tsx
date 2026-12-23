import type { Colors, PageLimit, Resume, Scale } from '@/model/types';
import { COLOUR_PRESETS, TEMPLATES } from '@/render';
import { contrast } from '@/render/shared';
import { Label } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { COPY } from '@/copy';
import { LOCALES, useT } from '@/i18n';

const PAGE_CHOICES: { id: PageLimit; name: string }[] = [{ id: 0, name: 'Auto' }, { id: 1, name: '1 page' }, { id: 2, name: '2 pages' }];
const SCALE_CHOICES: { id: Scale; name: string }[] = [{ id: 'small', name: 'Small' }, { id: 'normal', name: 'Normal' }, { id: 'large', name: 'Large' }, { id: 'xlarge', name: 'Extra large' }];

/** Template, text size, page length, colours and file language. Lives in the "Customise look" disclosure. */
export function LookControls({ resume, set, setColors, pageHeight, fitFailed }: {
  resume: Resume; set: (patch: Partial<Resume>) => void; setColors: (patch: Partial<Colors>) => void; pageHeight: number | null; fitFailed: boolean;
}) {
  const t = useT();
  const c = resume.style.colors;
  const limit = resume.style.pages;
  return (
    <div className="grid grid-cols-1 gap-3.5 pt-3">
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-[15px] font-bold">{t('Template')}</legend>
      {TEMPLATES.map((tp) => {
        const on = resume.style.template === tp.id;
        return (
          <label key={tp.id} className={cn('flex cursor-pointer items-start gap-3 rounded-md border p-3', on ? 'border-ink bg-tint ring-1 ring-ink' : 'border-rule hover:border-ink')}>
            <input type="radio" name="template" className="mt-1 size-5 accent-ink" checked={on} onChange={() => set({ style: { ...resume.style, template: tp.id } })} />
            <span><span className="block font-bold">{t(tp.name)}</span><span className="block text-sm text-muted">{t(tp.description)}</span></span>
          </label>
        );
      })}
    </fieldset>
    <fieldset>
      <legend className="mb-1 mt-2 text-[15px] font-bold">{t('Text size')}</legend>
      <div className="grid grid-cols-2 gap-1.5 min-[400px]:grid-cols-4">
        {SCALE_CHOICES.map((sc) => {
          const on = resume.style.scale === sc.id;
          return (
            <label key={sc.id} className={cn('flex min-h-11 cursor-pointer items-center justify-center rounded-md border px-1 text-center text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3', on ? 'border-ink bg-ink text-paper' : 'border-field hover:border-ink hover:bg-tint')}>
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
            <label key={pc.id} className={cn('flex min-h-11 items-center justify-center rounded-md border px-1 text-center text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3', !pageHeight ? 'cursor-not-allowed opacity-50' : 'cursor-pointer', on ? 'border-ink bg-ink text-paper' : 'border-field hover:border-ink hover:bg-tint')}>
              <input type="radio" name="pages" className="sr-only" disabled={!pageHeight} checked={on} onChange={() => set({ style: { ...resume.style, pages: pc.id } })} />
              {t(pc.name)}
            </label>
          );
        })}
      </div>
      <p className="mt-1 text-sm text-muted">
        {!pageHeight ? t('Bold is a web layout, so it has no pages to fit.')
          : !limit ? t('Auto keeps your text size. Choose 1 or 2 pages to shrink the text until the PDF fits.')
          : fitFailed ? t('Still too long at the smallest size. Shorten some text, or choose 2 pages.')
          : resume.style.fit < 1 ? t('Text shrunk to {n}% so it fits.', { n: Math.round(resume.style.fit * 100) })
          : t('Fits without shrinking the text.')}
      </p>
    </fieldset>
    <p className="mt-2 text-[15px] font-bold">{t('Colours: start from a combination')}</p>
    <div className="grid grid-cols-2 gap-2">
      {COLOUR_PRESETS.map((preset) => (
        <button key={preset.label} type="button" onClick={() => setColors({ main: preset.main, accent: preset.accent, soft: preset.soft })}
          className="flex min-h-12 items-center gap-2.5 rounded-md border border-rule bg-paper px-2.5 py-1.5 text-left text-sm font-semibold hover:border-ink hover:bg-tint">
          <span className="flex h-7 w-11 shrink-0 overflow-hidden rounded-sm border border-field" aria-hidden="true">
            <i className="flex-1" style={{ background: preset.main }} /><i className="flex-1" style={{ background: preset.accent }} /><i className="flex-1" style={{ background: preset.soft }} />
          </span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{t(preset.label)}</span>
        </button>
      ))}
    </div>
    <p className="mt-2 text-[15px] font-bold">{t('Or pick your own')}</p>
    <ColourPicker label={t('Main colour')} hint={t('The large coloured areas and the headings.')} value={c.main} onChange={(main) => setColors({ main })} />
    <ColourPicker label={t('Highlight colour')} hint={t('Buttons, underlines and small accents.')} value={c.accent} onChange={(accent) => setColors({ accent })} />
    <ColourPicker label={t('Soft background')} hint={t('Lightly tinted areas behind the content.')} value={c.soft} onChange={(soft) => setColors({ soft })} />
    {contrast(c.accent, c.main) < 3 ? <p role="status" className="rounded-md border border-ink p-3 text-[15px] font-semibold">{t(COPY.lowContrast)}</p> : null}
    <div className="grid gap-1">
      <Label htmlFor="resume-lang">{t('Language of the downloaded resume')}</Label>
      <p className="text-sm text-muted">{t('Sets the fixed words in the file, such as “Contact” and “Save as PDF”. Your own text stays as you typed it.')}</p>
      <select id="resume-lang" value={resume.style.lang} onChange={(e) => set({ style: { ...resume.style, lang: e.target.value } })} className="min-h-11 w-full rounded-md border border-field bg-paper px-3 text-base">
        {LOCALES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
    </div>
    <p className="text-sm text-muted">{t('Text switches between dark and white by itself so it stays readable.')}</p>
    </div>
  );
}

function ColourPicker({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (v: string) => void }) {
  const id = 'colour-' + label.replace(/\s+/g, '-').toLowerCase();
  return (
    <div className="grid grid-cols-[56px_1fr] items-center gap-x-3">
      <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value)} className="row-span-2 h-12 w-14 cursor-pointer rounded-md border border-field bg-paper p-0.5" />
      <Label htmlFor={id}>{label}</Label>
      <p className="text-sm text-muted">{hint}</p>
    </div>
  );
}
