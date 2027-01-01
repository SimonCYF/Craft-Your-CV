import { Copy, Download, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import type { Translate } from '@/i18n';
import { generateCoverLetter } from '@/review/coverLetter';

export function LetterTab({
  t,
  letter,
  hasAd,
  company,
  onCompany,
  manager,
  onManager,
  text,
  edited,
  onEdit,
  fileName,
  say,
}: {
  t: Translate;
  letter: ReturnType<typeof generateCoverLetter>;
  hasAd: boolean;
  company: string;
  onCompany: (v: string) => void;
  manager: string;
  onManager: (v: string) => void;
  text: string;
  edited: boolean;
  onEdit: (v: string | null) => void;
  fileName: string;
  say: (m: string) => void;
}) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      say(t('Copied. Paste it into your email or application.'));
    } catch {
      say(t('Could not copy. Select the text and copy it by hand.'));
    }
  };
  const save = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px] xl:grid-rows-[auto_1fr] xl:items-start">
      <div className="card p-4 sm:p-5 xl:col-start-2 xl:row-start-1">
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{t('Cover letter')}</h2>
        <p className="mt-1 text-muted">
          {hasAd
            ? t(
                'A first draft built from your resume and the advert. It only claims what your resume shows. Edit it freely.',
              )
            : t(
                'Paste a job advert in the Job match step to tailor the letter. Until then this is a general draft.',
              )}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          <div>
            <label htmlFor="cl-company" className="text-sm font-bold">
              {t('Company')}
            </label>
            <Input
              id="cl-company"
              className="mt-1"
              value={company}
              onChange={(e) => onCompany(e.target.value)}
              placeholder={t('Company name')}
            />
          </div>
          <div>
            <label htmlFor="cl-manager" className="text-sm font-bold">
              {t('Hiring manager (optional)')}
            </label>
            <Input
              id="cl-manager"
              className="mt-1"
              value={manager}
              onChange={(e) => onManager(e.target.value)}
              placeholder={t('For example: Ms Lim')}
            />
          </div>
        </div>
      </div>
      <div className="card min-w-0 p-4 sm:p-5 xl:col-start-1 xl:row-span-2 xl:row-start-1">
        <label htmlFor="cl-text" className="sr-only">
          {t('Cover letter text')}
        </label>
        <Textarea
          id="cl-text"
          value={text}
          onChange={(e) => onEdit(e.target.value)}
          rows={18}
          className="p-3 text-[15px] leading-relaxed"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Button variant="primary" size="sm" onClick={copy}>
              <Copy />
              {t('Copy')}
            </Button>
            <Button size="sm" className="whitespace-normal py-1" onClick={save}>
              <Download />
              {t('Download .txt')}
            </Button>
          </div>
          {edited && (
            <Button size="sm" variant="ghost" className="whitespace-normal py-1 text-left" onClick={() => onEdit(null)}>
              <RotateCcw />
              {t('Rewrite from my resume')}
            </Button>
          )}
          <span className="ml-auto text-sm text-muted">
            {t('{n} words', { n: text.split(/\s+/).filter(Boolean).length })}
          </span>
        </div>
        {edited && (
          <p className="mt-2 text-sm text-muted">
            {t(
              'Your edits are kept. Changing the company or advert will not overwrite them until you press “Rewrite from my resume”.',
            )}
          </p>
        )}
      </div>
      <div className="card p-4 sm:p-5 xl:col-start-2 xl:row-start-2">
        <h3 className="text-lg font-semibold">{t('Check before you send')}</h3>
        <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-[15px]">
          {letter.notes.map((n, i) => (
            <li key={i}>{t(n)}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
