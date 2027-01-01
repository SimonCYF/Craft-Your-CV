import { useState } from 'react';
import type { Section } from '@/model/types';
import { blankEntry } from '@/model/normalize';
import { BulletsEditor, Field, ImageField, ListEditor, More, Pair } from '@/components/form';
import { readLogo, readPicture } from '@/lib/files';
import { cn } from '@/lib/utils';
import { useT } from '@/i18n';

export type PickImage = (read: (file: File) => Promise<string>, then: (dataUrl: string) => void) => (file: File) => void;

export function SectionForm({ section: s, onChange, pick, quick, initialEntry, onEntry }: { section: Section; onChange: (patch: Partial<Section>) => void; pick: PickImage; quick?: 'Experience' | 'Education' | 'Skills'; initialEntry?: number; onEntry?: (index: number) => void }) {
  const t = useT();
  const rename = (<More label={t('Rename section')}><Pair>
    <Field label={t('Section title')} value={s.title} onChange={(title) => onChange({ title })} />
    <Field label={t('Small note under the title (optional)')} value={s.note} onChange={(note) => onChange({ note })} />
  </Pair></More>);
  const open = { initialIndex: initialEntry, onOpen: onEntry };
  if (s.type === 'text') {
    return (<>
      <Field label={t('Headline')} placeholder={t('Say what kind of work you do in one line.')} value={s.lead} onChange={(lead) => onChange({ lead })} />
      <Field label={t('Paragraph')} multiline rows={4} placeholder={t('Then add two or three sentences: the problems you like, the tools you reach for, and what you are looking for next.')} value={s.body} onChange={(body) => onChange({ body })} />
      <p className="text-[15px] font-bold">{t('Quick facts')}</p>
      <ListEditor items={s.facts} onChange={(facts) => onChange({ facts })} noun="fact" label={(f) => f.label} blank={() => ({ label: '', value: '' })}>
        {(f, set) => (<Pair>
          <Field label={t('Label')} hint={t('For example: Based in, Now, Languages.')} value={f.label} onChange={(label) => set({ label })} />
          <Field label={t('Text')} value={f.value} onChange={(value) => set({ value })} />
        </Pair>)}
      </ListEditor>
      {rename}
    </>);
  }
  if (s.type === 'timeline') {
    return (<>
      <ListEditor items={s.items} onChange={(items) => onChange({ items })} noun="entry" label={(i) => [i.title, i.org].filter(Boolean).join(', ')}
        blank={blankEntry} {...open} initialIndex={quick ? initialEntry ?? 0 : initialEntry}>
        {(i, set) => (<>
          <Pair>
            <Field label={t('Title')} placeholder={quick === 'Education' ? t('Qualification or course') : t('Software Engineer')} value={i.title} onChange={(title) => set({ title })} />
            <Field label={t('Organisation')} placeholder={t('Company or school name')} value={i.org} onChange={(org) => set({ org })} />
          </Pair>
          <Pair>
            <Field className={quick ? 'col-span-full' : undefined} label={t('Dates')} placeholder="Apr 2024 – Present" value={i.when} onChange={(when) => set({ when })} />
            {!quick && <Field label={t('Place (optional)')} placeholder="Kuala Lumpur" value={i.where} onChange={(where) => set({ where })} />}
          </Pair>
          {quick !== 'Education' && <BulletsEditor label={t('Bullet points')} hint={t('Say what you did and what changed. Press Enter for the next bullet.')} placeholder={t('Trained new hires to run opening shifts on their own.')} items={i.bullets} onChange={(bullets) => set({ bullets })} showFirst />}
          {!quick && <More label={t('More options')} defaultOpen={!!(i.logo || i.body.trim() || i.points.length)}>
            <ImageField label={t('Organisation icon (optional)')} hint={t('A small logo shown beside the title.')} value={i.logo} onPick={pick(readLogo, (logo) => set({ logo }))} onRemove={() => set({ logo: '' })} />
            <Field label={t('Short description (optional)')} multiline placeholder={t('Result or one notable thing (optional).')} value={i.body} onChange={(body) => set({ body })} />
            <p className="text-[15px] font-bold">{t('Projects (optional)')}</p>
            <ListEditor items={i.points} onChange={(points) => set({ points })} noun="project" label={(pt) => pt.title} blank={() => ({ title: '', desc: '', stack: '', bullets: [] as string[] })}>
              {(pt, setPt) => (<>
                <Field label={t('Title')} placeholder={t('Customer portal')} value={pt.title} onChange={(title) => setPt({ title })} />
                <Field label={t('What it was, your part, the result')} multiline rows={4} hint={t('One to three sentences. Numbers help: team size, users, time saved.')} placeholder={t('What it was, your part in it, and the result.')} value={pt.desc} onChange={(desc) => setPt({ desc })} />
                <BulletsEditor label={t('Bullet points (optional)')} placeholder={t('Start each bullet with what you did.')} items={pt.bullets} onChange={(bullets) => setPt({ bullets })} />
                <Field label={t('Tools used (optional)')} hint={t('For example: Java · Quarkus · PostgreSQL')} placeholder="Java · React · PostgreSQL" value={pt.stack} onChange={(stack) => setPt({ stack })} />
              </>)}
            </ListEditor>
          </More>}
        </>)}
      </ListEditor>
      {!quick && rename}
    </>);
  }
  if (s.type === 'tags') {
    if (quick) {
      const [first, ...rest] = s.groups;
      return <TagsField label={t('Skills')} value={first?.items ?? []} onChange={(items) => onChange({ groups: [{ name: first?.name ?? '', items }, ...rest] })} />;
    }
    return (<>
      <ListEditor items={s.groups} onChange={(groups) => onChange({ groups })} noun="group" label={(g) => g.name} blank={() => ({ name: '', items: [] as string[] })} {...open}>
        {(g, set) => (<>
          <Field label={t('Group name')} placeholder={t('Back end')} value={g.name} onChange={(name) => set({ name })} />
          <TagsField value={g.items} onChange={(items) => set({ items })} />
        </>)}
      </ListEditor>
      {rename}
    </>);
  }
  if (s.type === 'levels') {
    return (<>
      <ListEditor items={s.items} onChange={(items) => onChange({ items })} noun="item" label={(i) => [i.name, i.label].filter(Boolean).join(', ')} blank={() => ({ name: '', label: '', level: 0 })} {...open}>
        {(i, set) => (<>
          <Pair>
            <Field label={t('Name')} hint={t('For example: English.')} value={i.name} onChange={(name) => set({ name })} />
            <Field label={t('Level in words (optional)')} hint={t('For example: Native, Fluent, Conversational, Basic.')} value={i.label} onChange={(label) => set({ label })} />
          </Pair>
          <fieldset>
            <legend className="mb-1 text-[15px] font-semibold">{t('Level shown as dots')}</legend>
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <label key={n} className={cn('flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border px-2 text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3', i.level === n ? 'border-ink bg-ink text-paper' : 'border-field hover:border-ink hover:bg-tint')}>
                  <input type="radio" className="sr-only" checked={i.level === n} onChange={() => set({ level: n })} />
                  {n === 0 ? t('None') : n}
                </label>
              ))}
            </div>
          </fieldset>
        </>)}
      </ListEditor>
      {rename}
    </>);
  }
  if (s.type === 'gallery') {
    return (<>
      <ListEditor items={s.items} onChange={(items) => onChange({ items })} noun="picture" label={(i) => i.caption || (i.image ? t('Picture') : '')} blank={() => ({ image: '', caption: '' })} {...open}>
        {(i, set) => (<>
          <ImageField label={t('Picture')} shape="wide" hint={t('JPG or PNG. Large pictures are shrunk to fit.')} value={i.image} onPick={pick(readPicture, (image) => set({ image }))} onRemove={() => set({ image: '' })} />
          <Field label={t('Caption (optional)')} hint={t('Also read aloud by screen readers, so say what the picture shows.')} value={i.caption} onChange={(caption) => set({ caption })} />
        </>)}
      </ListEditor>
      {rename}
    </>);
  }
  return (<>
    <ListEditor items={s.items} onChange={(items) => onChange({ items })} noun="item" label={(i) => i.name} blank={() => ({ name: '', url: '', meta: '', desc: '' })} {...open}>
      {(i, set) => (<>
        <Field label={t('Name')} placeholder={t('Name of the certificate, award or project')} value={i.name} onChange={(name) => set({ name })} />
        <Pair>
          <Field label={t('Link (optional)')} placeholder="https://" type="url" value={i.url} onChange={(url) => set({ url })} />
          <Field label={t('Small note (optional)')} hint={t("Shown on the right. For example: a year, an expiry date, or a person's role.")} value={i.meta} onChange={(meta) => set({ meta })} />
        </Pair>
        <Field label={t('Description (optional)')} hint={t('For a reference: how you know them and how to reach them.')} multiline value={i.desc} onChange={(desc) => set({ desc })} />
      </>)}
    </ListEditor>
    {rename}
  </>);
}

/** Skills typed as one comma-separated line. Keeps what you typed (including a trailing comma) while you are typing. */
function TagsField({ value, onChange, label }: { value: string[]; onChange: (items: string[]) => void; label?: string }) {
  const t = useT();
  const [text, setText] = useState(value.join(', '));
  return (
    <Field label={label ?? t('Items')} multiline hint={t('Separate each one with a comma.')} placeholder="Java, Spring Boot, Node.js" value={text}
      onChange={(v) => { setText(v); onChange(v.split(',').map((x) => x.trim()).filter(Boolean)); }} />
  );
}
