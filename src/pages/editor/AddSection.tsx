import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { SectionType } from '@/model/types';
import { LAYOUT_CHOICES, SECTION_CHOICES } from '@/model/presets';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/input';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Field } from '@/components/form';
import { useT } from '@/i18n';

export function AddSection({ onAdd }: { onAdd: (type: SectionType, title: string) => void }) {
  const t = useT();
  const [name, setName] = useState('');
  const [layout, setLayout] = useState<SectionType>('timeline');
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="primary" className="w-full"><Plus />{t('Add section')}</Button></DialogTrigger>
      <DialogContent title={t('Add a section')} description={t('Pick a ready-made one, or make your own at the bottom. Everything can be renamed afterwards.')}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {SECTION_CHOICES.map((choice) => (
            <li key={choice.title}>
              <DialogClose asChild>
                <button type="button" onClick={() => onAdd(choice.type, t(choice.title))} className="h-full w-full rounded-lg border border-rule p-3 text-left hover:border-ink hover:bg-tint">
                  <span className="block font-bold">{t(choice.title)}</span>
                  <span className="block text-sm text-muted">{t(choice.hint)}</span>
                </button>
              </DialogClose>
            </li>
          ))}
        </ul>
        <form className="mt-5 grid gap-3 border-t border-rule pt-4" onSubmit={(e) => e.preventDefault()}>
          <h3 className="text-lg font-semibold">{t('Custom section')}</h3>
          <Field label={t('Section name')} hint={t('Anything you like: Publications, Hobbies, Military service…')} value={name} onChange={setName} />
          <div className="grid gap-1">
            <Label htmlFor="custom-layout">{t('How it is laid out')}</Label>
            <select id="custom-layout" value={layout} onChange={(e) => setLayout(e.target.value as SectionType)} className="min-h-11 w-full rounded-md border border-field bg-paper px-3 text-base">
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
