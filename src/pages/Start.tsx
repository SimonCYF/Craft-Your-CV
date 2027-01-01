import { useRef, useState } from 'react';
import {
  ClipboardPaste,
  FileUp,
  PenLine,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
  Upload,
} from 'lucide-react';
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

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 id="start-h" className="text-2xl font-bold tracking-tight sm:text-3xl">
        {t('Start your resume')}
      </h1>
      <Button
        className="whitespace-normal"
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
      <section aria-labelledby="start-h" className={page}>
        {header}
        <p role="status" className="card flex items-center gap-3 p-6 text-lg font-semibold">
          <Spinner />
          {t(busy === 'file' ? 'Reading your file…' : 'Reading your details…')}
        </p>
      </section>
    );

  const card = 'card flex min-w-0 flex-col gap-3 p-4 sm:p-5';
  const title = 'flex items-center gap-2 text-lg font-semibold [&_svg]:size-5 [&_svg]:shrink-0';

  return (
    <section aria-labelledby="start-h" className={page}>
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

      <div className={`${card} sm:flex-row sm:items-center sm:gap-5`}>
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <PenLine className="mt-1 size-5 shrink-0" aria-hidden />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{t('Start from scratch')}</h2>
            <p className="text-muted">
              {t('Add your contact details, experience, education and skills, then save as PDF.')}
            </p>
          </div>
        </div>
        <Button variant="accent" className="whitespace-normal sm:max-w-[40%]" onClick={scratch}>
          <PenLine />
          {t('Start from scratch')}
        </Button>
      </div>

      {/* Above the cards: choosing a file reads it at once, so the notice has to come first */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-rule px-1 pt-2 text-[15px]">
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

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <div
          className={card}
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
          <h2 className={title}>
            <FileUp aria-hidden />
            {t('Upload my old CV')}
          </h2>
          <div
            className={`flex flex-1 flex-col items-center justify-center gap-3 rounded-md border border-dashed p-4 text-center ${drag ? 'border-ink bg-tint' : 'border-field'}`}
          >
            <Upload className="size-8 text-muted" aria-hidden />
            <p className="max-w-sm text-muted">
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
              className="whitespace-normal"
              aria-describedby="start-privacy"
              onClick={() => fileInput.current?.click()}
            >
              <FileUp />
              {t('Choose a file')}
            </Button>
          </div>
        </div>

        <div className={card}>
          <h2 className={title}>
            <ClipboardPaste aria-hidden />
            {t('Paste my details')}
          </h2>
          <Label htmlFor="start-paste" className="text-muted">
            {t('Paste your LinkedIn About and Experience, or an old CV.')}
          </Label>
          <Textarea
            id="start-paste"
            rows={6}
            className="min-h-40 flex-1"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          <Button
            variant="primary"
            className="whitespace-normal"
            aria-describedby="start-privacy"
            disabled={!pasted.trim()}
            onClick={readPaste}
          >
            <ClipboardPaste />
            {t('Fill in my CV')}
          </Button>
        </div>
      </div>
    </section>
  );
}
