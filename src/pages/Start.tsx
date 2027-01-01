import { useRef, useState, type DragEvent } from 'react';
import { flushSync } from 'react-dom';
import { RotateCcw, ShieldCheck, TriangleAlert, Upload } from 'lucide-react';
import type { Resume, StoredResume } from '@/model/types';
import { blankResume, exampleResume } from '@/model/presets';
import { normalize } from '@/model/normalize';
import { loadResumeFile, readErrorText, readText, type Loaded } from '@/review/extract';
import { aiAvailable } from '@/review/ai';
import { Button } from '@/components/ui/button';
import { Label, Textarea } from '@/components/ui/input';
import { useToast } from '@/lib/toast';
import { COPY } from '@/copy';
import { useI18n } from '@/i18n';
import { Spinner } from './review/shared';

interface Props {
  onCreate: (
    resume: Resume,
    name: string,
    open?: boolean,
    extra?: Pick<StoredResume, 'quickStep'>,
  ) => string;
}

const KEY = 'cyv-read-on-device';
const loadChoice = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

/* The first step of a new CV: bring what you already have, instead of retyping it. */
export default function Start({ onCreate }: Props) {
  const { t, locale } = useI18n();
  const say = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [deviceOnly, setDeviceOnly] = useState(loadChoice);
  const [busy, setBusy] = useState<'file' | 'paste' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [pasted, setPasted] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const retry = useRef<(() => void) | null>(null);

  const useAi = aiAvailable && !deviceOnly;

  function choose(on: boolean) {
    setDeviceOnly(on);
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {
      /* private window: the choice just is not remembered */
    }
  }

  const scratch = () =>
    onCreate(blankResume('classic', locale), t('My resume'), true, { quickStep: 'Your details' });

  async function run(kind: 'file' | 'paste', job: () => Promise<Loaded>) {
    retry.current = () => void run(kind, job);
    setError(null);
    setBusy(kind);
    try {
      const loaded = await job();
      const resume = normalize(loaded.resume);
      const name = resume.profile.fullName.trim() || t('My resume');
      say(
        t(
          loaded.how === 'exact'
            ? COPY.uploadDone
            : 'We filled in what we found. Check each section.',
        ),
      );
      onCreate(resume, name);
    } catch (err) {
      setError(t(readErrorText(err)));
      setBusy(null);
    }
  }

  function pickFile(f: File | undefined) {
    if (fileInput.current) fileInput.current.value = '';
    if (f) void run('file', () => loadResumeFile(f, { ai: useAi }));
  }

  function readPaste() {
    const text = pasted;
    if (text.replace(/\s/g, '').length < 40) {
      retry.current = null;
      setError(t('That is too short to read. Paste a bit more text, such as your whole old CV.'));
      return;
    }
    void run('paste', () => readText(text, { ai: useAi }));
  }

  function togglePaste() {
    // flushSync: the box has to be visible before it can take focus
    flushSync(() => setPasteOpen(!pasteOpen));
    if (!pasteOpen) document.getElementById('start-paste')?.focus();
  }

  // Files only, so dragging text into the paste box still works
  const hasFile = (e: DragEvent) => e.dataTransfer.types.includes('Files');
  // On the whole section, so a near miss never makes the browser open the file
  const drop = {
    onDragOver: (e: DragEvent) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      setDrag(!busy);
    },
    onDragLeave: (e: DragEvent) => {
      // dragleave also fires when the pointer moves onto a child
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
    },
    onDrop: (e: DragEvent) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      setDrag(false);
      if (!busy) pickFile(e.dataTransfer.files[0]);
    },
  };

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 id="start-h" className="text-2xl font-bold tracking-tight sm:text-3xl">
        {t('Start your resume')}
      </h1>
      <Button
        variant="ghost"
        className="-mx-4 whitespace-normal"
        disabled={!!busy}
        onClick={() => onCreate(exampleResume('classic', locale), t('My resume'))}
      >
        {t('See an example')}
      </Button>
    </div>
  );

  const page = 'grid grid-cols-[minmax(0,1fr)] gap-4';

  if (busy)
    return (
      <section aria-labelledby="start-h" className={page} {...drop}>
        {header}
        <p role="status" className="card flex items-center gap-3 p-6 text-lg font-semibold">
          <Spinner />
          {t(busy === 'file' ? 'Reading your file…' : 'Reading your details…')}
        </p>
      </section>
    );

  const choice = 'flex min-w-0 flex-col items-start gap-2';

  return (
    <section aria-labelledby="start-h" className={page} {...drop}>
      {header}

      {error && (
        <div
          role="alert"
          className="card flex flex-wrap items-center gap-3 border-bad p-4 text-[15px]"
        >
          <TriangleAlert className="size-5 shrink-0 text-bad" aria-hidden />
          <p className="min-w-52 flex-1 font-semibold">{error}</p>
          <Button size="sm" onClick={() => (retry.current ? retry.current() : setError(null))}>
            <RotateCcw />
            {t('Try again')}
          </Button>
          <Button size="sm" onClick={scratch}>
            {t('Start from scratch')}
          </Button>
        </div>
      )}

      {/* Above the drop area: choosing a file reads it at once, so the notice has to come first */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-[15px]">
        <p id="start-privacy" className="flex min-w-0 flex-1 basis-64 items-start gap-2 py-1">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t(
            useAi
              ? 'AI reads your CV to fill in the form. The text is sent to our server, then to Anthropic.'
              : 'Your CV is read on this device. Nothing is uploaded.',
          )}
        </p>
        {aiAvailable && (
          <label htmlFor="start-device" className="flex min-h-11 cursor-pointer items-center gap-2">
            <input
              id="start-device"
              type="checkbox"
              className="size-5 shrink-0 accent-ink"
              checked={deviceOnly}
              onChange={(e) => choose(e.target.checked)}
            />
            {t('Read on this device only (no AI)')}
          </label>
        )}
      </div>

      <div
        className={`flex min-h-56 flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-5 text-center transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] sm:min-h-[300px] ${drag ? 'border-on-accent bg-accent' : 'border-field'}`}
      >
        <Upload className="size-10" aria-hidden />
        <h2 className="text-2xl font-bold tracking-tight">{t('Upload my old CV')}</h2>
        <p className={`max-w-md ${drag ? '' : 'text-muted'}`}>
          {t(
            'PDF, Word (.docx), HTML or JSON from this app, or a text file. Drop it here or choose it.',
          )}
        </p>
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,.docx,.html,.htm,.json,.txt,.md,text/plain,text/html,application/json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          tabIndex={-1}
          aria-label={t('Upload my old CV')}
          onChange={(e) => pickFile(e.target.files?.[0])}
        />
        <Button
          variant="accent"
          className={`mt-1 whitespace-normal ${drag ? 'border-on-accent' : ''}`}
          aria-describedby="start-privacy"
          onClick={() => fileInput.current?.click()}
        >
          {t('Choose a file')}
        </Button>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 px-1 pt-2 sm:grid-cols-2">
        <div className={choice}>
          <h2 className="text-lg font-semibold">{t('Paste my details')}</h2>
          <p className="text-muted">{t('From LinkedIn or an old CV.')}</p>
          <Button
            className="mt-auto whitespace-normal"
            aria-expanded={pasteOpen}
            aria-controls="start-paste-area"
            onClick={togglePaste}
          >
            {t('Paste text')}
          </Button>
        </div>

        <div className={choice}>
          <h2 className="text-lg font-semibold">{t('Start from scratch')}</h2>
          <p className="text-muted">
            {t('Add your contact details, experience, education and skills, then save as PDF.')}
          </p>
          <Button className="mt-auto whitespace-normal" onClick={scratch}>
            {t('Start from scratch')}
          </Button>
        </div>

        <div id="start-paste-area" hidden={!pasteOpen} className="grid gap-2 sm:col-span-2">
          <Label htmlFor="start-paste">
            {t('Paste your LinkedIn About and Experience, or an old CV.')}
          </Label>
          <Textarea
            id="start-paste"
            rows={8}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          <Button
            variant="primary"
            className="whitespace-normal sm:justify-self-start"
            aria-describedby="start-privacy"
            disabled={!pasted.trim()}
            onClick={readPaste}
          >
            {t('Fill in my CV')}
          </Button>
        </div>
      </div>
    </section>
  );
}
