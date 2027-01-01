import type { RefObject } from 'react';
import {
  ClipboardPaste,
  FileUp,
  FolderOpen,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import type { StoredResume } from '@/model/types';
import { Tabs } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import type { Translate } from '@/i18n';
import { Spinner, StepNav, type Source } from './shared';
import { aiAvailable } from '@/review/ai';
import { TemplateThumb } from '@/components/TemplateThumb';
import { cn } from '@/lib/utils';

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
    // The whole step catches a dropped file, so a near miss does not make the browser open it and lose the page.
    <div
      className="flex flex-1 flex-col gap-4"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        if (busy) return;
        // Reading starts at once and may use AI, so first show the tab that says so
        if (source === 'upload') onPick(e.dataTransfer.files[0]);
        else onSource('upload');
      }}
    >
      <section aria-labelledby="src-h">
        <h2 id="src-h" className="text-lg font-semibold">
          {t('Choose the resume to review')}
        </h2>
        <Tabs
          label={t('Where is your resume?')}
          value={source}
          onChange={onSource}
          className="mt-3 [&_button]:gap-2 max-sm:[&_svg]:hidden"
          items={[
            { id: 'saved', label: t('Saved'), icon: FolderOpen },
            { id: 'upload', label: t('Upload'), icon: FileUp },
            { id: 'paste', label: t('Paste'), icon: ClipboardPaste },
          ]}
        />

        <div className="mt-4" aria-busy={busy}>
          {source === 'saved' &&
            (list.length ? (
              <fieldset className="min-w-0">
                <legend className="sr-only">{t('Choose one of your resumes')}</legend>
                <div className="mt-1 grid max-h-96 gap-2 overflow-y-auto p-1 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map((r) => (
                    <label
                      key={r.id}
                      className={cn(
                        'flex min-w-0 cursor-pointer items-center gap-3 rounded-md border bg-paper p-2',
                        r.id === savedId ? 'border-ink ring-1 ring-ink' : 'border-rule hover:border-field',
                      )}
                    >
                      <input
                        type="radio"
                        name="saved-pick"
                        checked={r.id === savedId}
                        onChange={() => onSavedId(r.id)}
                        className="size-5 shrink-0 accent-ink"
                      />
                      <span className="shrink-0">
                        <TemplateThumb resume={r.resume} width={56} />
                      </span>
                      <span className="min-w-0 wrap-anywhere">
                        <span className="block font-semibold">{r.name || t('Untitled resume')}</span>
                        {r.masterId && r.target && (
                          <span className="block text-sm text-muted">{t('Version for {role}', { role: r.target })}</span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : (
              <p className="text-[15px] text-muted">
                {t('You have no saved resumes yet. Upload or paste one instead.')}
              </p>
            ))}

          {source === 'upload' && aiAvailable && (
            <p id="upload-privacy" className="mb-3 flex items-start gap-2 text-[15px]">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t('AI reads your CV to fill in the form. The text is sent to our server, then to Anthropic.')}
            </p>
          )}
          {source === 'upload' && (
            <div
              className="flex min-h-56 flex-col items-center justify-center rounded-md border-2 border-dashed border-field bg-paper p-3 text-center sm:min-h-72 sm:p-6"
            >
              <FileUp aria-hidden className="mb-3 size-10 text-muted" />
              <Button
                variant="primary"
                className="w-full whitespace-normal py-1 sm:w-auto sm:min-w-64"
                aria-describedby={aiAvailable ? 'upload-privacy' : undefined}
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
                  className="mt-3 flex flex-wrap items-center gap-3 rounded-md bg-sand p-3 text-left text-[15px]"
                >
                  <TriangleAlert className="size-5 shrink-0" aria-hidden />
                  <p className="min-w-40 flex-1 font-semibold">{error}</p>
                  <Button size="sm" onClick={onRetry}>
                    <RotateCcw />
                    {t('Try again')}
                  </Button>
                </div>
              )}
              <p className="mt-2 text-sm text-muted wrap-anywhere">
                {fileName
                  ? t('Loaded: {name}', { name: fileName })
                  : t('PDF, Word (.docx), HTML, text, or a file downloaded from this site.')}
              </p>
            </div>
          )}

          {source === 'paste' && (
            <>
              <label htmlFor="paste-box" className="text-sm font-bold">
                {t('Paste your resume text')}
              </label>
              <Textarea
                id="paste-box"
                value={pasted}
                onChange={(e) => onPasted(e.target.value)}
                rows={10}
                placeholder={t(
                  'Name, contact details, then sections such as Experience, Education, Skills…',
                )}
                className="mt-1 text-[15px]"
              />
            </>
          )}
        </div>
      </section>
      <StepNav next={{ label: t('Continue to review'), onClick: onContinue, disabled: !canContinue }} />
    </div>
  );
}
