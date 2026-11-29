import { useRef, useState } from 'react';
import { ClipboardPaste, FileUp, PenLine, RotateCcw, TriangleAlert } from 'lucide-react';
import type { Resume } from '@/model/types';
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
  onCreate: (resume: Resume, name: string, open?: boolean) => string;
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

  const scratch = () => onCreate(blankResume('classic', locale), t('My resume'));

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

  if (busy)
    return (
      <section aria-labelledby="start-h" className="grid gap-6">
        <h1 id="start-h" className="text-3xl font-bold tracking-tight sm:text-4xl">
          {t('Start your resume')}
        </h1>
        <p
          role="status"
          className="flex items-center gap-3 rounded-sm border-2 border-ink p-6 text-lg font-semibold"
        >
          <Spinner />
          {t(busy === 'file' ? 'Reading your file…' : 'Reading your details…')}
        </p>
      </section>
    );

  const note = (what: 'file' | 'text') =>
    useAi
      ? what === 'file'
        ? 'AI reads your file to fill in your CV. The text is sent to our server, then to Anthropic. We do not save it, but a short excerpt may appear in error logs if reading fails.'
        : 'AI reads your text to fill in your CV. The text is sent to our server, then to Anthropic. We do not save it, but a short excerpt may appear in error logs if reading fails.'
      : what === 'file'
        ? 'Your file is read on this device. Nothing is uploaded.'
        : 'Your text is read on this device. Nothing is uploaded.';

  const device = (id: string) =>
    aiAvailable && (
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px]">
        <input
          id={id}
          type="checkbox"
          className="size-5 accent-ink"
          checked={deviceOnly}
          onChange={(e) => choose(e.target.checked)}
        />
        {t('Read on this device only (no AI)')}
      </label>
    );

  const card = 'flex flex-col gap-3 rounded-sm border-2 border-ink bg-paper p-5';

  return (
    <section aria-labelledby="start-h">
      <div className="border-b-[3px] border-ink pb-3">
        <h1 id="start-h" className="text-3xl font-bold tracking-tight sm:text-4xl">
          {t('Start your resume')}
        </h1>
        <p className="mt-2 max-w-[60ch] text-[15px] text-muted">
          {t('Skip the retyping. Bring what you already have, then check and polish it.')}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center gap-3 rounded-sm border-2 border-ink bg-accent p-3 text-[15px] text-on-accent"
        >
          <TriangleAlert className="size-5 shrink-0" aria-hidden />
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

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <div
          className={`${card} ${drag ? 'bg-tint' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pickFile(e.dataTransfer.files[0]);
          }}
        >
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <FileUp className="size-5" aria-hidden />
            {t('Upload my old CV')}
          </h2>
          <p className="text-muted">
            {t(
              'PDF, Word (.docx), HTML or JSON from this app, or a text file. Drop it here or choose it.',
            )}
          </p>
          <div className="flex-1" />
          <p className="text-[15px] text-muted">{t(note('file'))}</p>
          {device('device-file')}
          <input
            ref={fileInput}
            type="file"
            accept=".pdf,.docx,.html,.htm,.json,.txt,.md,text/plain,text/html,application/json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="sr-only"
            tabIndex={-1}
            aria-label={t('Upload my old CV')}
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          <Button variant="primary" onClick={() => fileInput.current?.click()}>
            <FileUp />
            {t('Choose a file')}
          </Button>
        </div>

        <div className={card}>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <ClipboardPaste className="size-5" aria-hidden />
            {t('Paste my details')}
          </h2>
          <Label htmlFor="start-paste" className="text-muted">
            {t('Paste your LinkedIn About and Experience, or an old CV.')}
          </Label>
          <Textarea
            id="start-paste"
            rows={6}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          <p className="text-[15px] text-muted">{t(note('text'))}</p>
          {device('device-paste')}
          <Button variant="primary" disabled={!pasted.trim()} onClick={readPaste}>
            <ClipboardPaste />
            {t('Fill in my CV')}
          </Button>
        </div>

        <div className={card}>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <PenLine className="size-5" aria-hidden />
            {t('Start from scratch')}
          </h2>
          <p className="text-muted">
            {t('Begin with an empty Classic resume and fill in each section yourself.')}
          </p>
          <div className="flex-1" />
          <Button variant="primary" onClick={scratch}>
            <PenLine />
            {t('Start from scratch')}
          </Button>
        </div>
      </div>

      <p className="mt-6">
        <button
          type="button"
          className="inline-flex min-h-11 items-center text-[15px] underline underline-offset-2 hover:no-underline"
          onClick={() => onCreate(exampleResume('classic', locale), t('My resume'))}
        >
          {t('See an example')}
        </button>
      </p>
    </section>
  );
}
