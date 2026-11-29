import type { RefObject } from 'react';
import {
  ChevronRight,
  ClipboardPaste,
  FileUp,
  FolderOpen,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react';
import type { StoredResume } from '@/model/types';
import { Tabs } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import type { Translate } from '@/i18n';
import { Spinner, type Source } from './shared';

interface Props {
  t: Translate;
  list: StoredResume[];
  source: Source;
  onSource: (s: Source) => void;
  savedId: string;
  onSavedId: (id: string) => void;
  fileInput: RefObject<HTMLInputElement | null>;
  fileName: string | null;
  busy: boolean;
  /** Plain-language reason the last file could not be read, or null. */
  error: string | null;
  onPick: (f: File | undefined) => void;
  onRetry: () => void;
  pasted: string;
  onPasted: (v: string) => void;
  canContinue: boolean;
  onContinue: () => void;
}

export function UploadStep({
  t,
  list,
  source,
  onSource,
  savedId,
  onSavedId,
  fileInput,
  fileName,
  busy,
  error,
  onPick,
  onRetry,
  pasted,
  onPasted,
  canContinue,
  onContinue,
}: Props) {
  return (
    <div className="grid gap-4">
      <p className="max-w-[70ch] text-muted">
        {t(
          'Start by choosing the resume you want checked. Next you get the review, then you can match it to a job.',
        )}
      </p>
      <section className="rounded-sm border-2 border-ink bg-paper p-5" aria-labelledby="src-h">
        <h2 id="src-h" className="text-xl font-semibold">
          {t('Choose the resume to review')}
        </h2>
        <Tabs
          variant="stack"
          label={t('Where is your resume?')}
          value={source}
          onChange={onSource}
          className="mt-3"
          items={[
            { id: 'saved', label: t('Saved'), icon: FolderOpen },
            { id: 'upload', label: t('Upload'), icon: FileUp },
            { id: 'paste', label: t('Paste'), icon: ClipboardPaste },
          ]}
        />

        <div className="mt-4" aria-busy={busy}>
          {source === 'saved' &&
            (list.length ? (
              <>
                <label htmlFor="saved-pick" className="text-sm font-bold">
                  {t('Choose one of your resumes')}
                </label>
                <select
                  id="saved-pick"
                  value={savedId}
                  onChange={(e) => onSavedId(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-sm border-2 border-ink bg-paper px-2 font-semibold"
                >
                  {list.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name || t('Untitled resume')}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <p className="text-[15px] text-muted">
                {t('You have no saved resumes yet. Upload or paste one instead.')}
              </p>
            ))}

          {source === 'upload' && (
            <>
              <Button
                variant="primary"
                className="w-full"
                disabled={busy}
                onClick={() => fileInput.current?.click()}
              >
                {busy ? <Spinner /> : <FileUp />}
                {busy
                  ? t('Reading…')
                  : fileName
                    ? t('Choose another file')
                    : t('Upload your resume')}
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept=".pdf,.docx,.html,.htm,.json,.txt,.md,text/plain,application/pdf"
                className="sr-only"
                aria-label={t('Upload a resume file')}
                onChange={(e) => onPick(e.target.files?.[0])}
              />
              {busy && (
                <p role="status" className="mt-2 text-sm font-semibold">
                  {t('Reading your file. This can take a few seconds.')}
                </p>
              )}
              {error && !busy && (
                <div
                  role="alert"
                  className="mt-3 flex flex-wrap items-center gap-3 rounded-sm border-2 border-ink bg-accent p-3 text-[15px]"
                >
                  <TriangleAlert className="size-5 shrink-0" aria-hidden />
                  <p className="min-w-52 flex-1 font-semibold">{error}</p>
                  <Button size="sm" onClick={onRetry}>
                    <RotateCcw />
                    {t('Try again')}
                  </Button>
                </div>
              )}
              <p className="mt-2 text-sm text-muted">
                {fileName
                  ? t('Loaded: {name}', { name: fileName })
                  : t('PDF, Word (.docx), HTML, text, or a file downloaded from this site.')}
              </p>
            </>
          )}

          {source === 'paste' && (
            <>
              <label htmlFor="paste-box" className="text-sm font-bold">
                {t('Paste your resume text')}
              </label>
              <textarea
                id="paste-box"
                value={pasted}
                onChange={(e) => onPasted(e.target.value)}
                rows={10}
                placeholder={t(
                  'Name, contact details, then sections such as Experience, Education, Skills…',
                )}
                className="mt-1 w-full rounded-sm border-2 border-ink bg-paper p-2 text-[15px]"
              />
            </>
          )}
        </div>
      </section>
      <div className="flex justify-end">
        <Button variant="primary" disabled={!canContinue} onClick={onContinue}>
          {t('Continue to review')}
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
