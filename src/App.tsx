import { useCallback, useEffect, useRef, useState } from 'react';
import type { Resume, StoredResume } from '@/model/types';
import { loadAll, saveAll } from '@/model/store';
import { newId } from '@/model/normalize';
import { Button } from '@/components/ui/button';
import { ToastProvider, useToast } from '@/lib/toast';
import { COPY } from '@/copy';
import { useT } from '@/i18n';
import Home from '@/pages/Home';
import Editor from '@/pages/Editor';
import Review from '@/pages/Review';
import type { View } from '@/components/AppShell';

export type SaveState = 'saved' | 'saving' | 'failed';

const routeId = () => (location.hash.startsWith('#/edit/') ? location.hash.slice(7).split('?')[0] : null);
/** null when not on the review page; otherwise the resume to review ('' for none picked) */
const reviewRoute = () => (/^#\/review(\/|$)/.test(location.hash) ? location.hash.slice(9) : null);
function Shell() {
  const say = useToast();
  const t = useT();
  const [list, setList] = useState<StoredResume[] | null>(null); // null while loading
  const [openId, setOpenId] = useState<string | null>(routeId());
  const [reviewId, setReviewId] = useState<string | null>(reviewRoute());
  /* The Home view asked for from another page; null = Home decides */
  const [homeView, setHomeView] = useState<View | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const loaded = useRef(false);
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    loadAll().then((l) => {
      setList(l);
    });
  }, []);
  useEffect(() => {
    const onHash = () => {
      setOpenId(routeId());
      setReviewId(reviewRoute());
      if (routeId() || reviewRoute() !== null) setHomeView(null);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  /* Autosave shortly after every change */
  useEffect(() => {
    if (list === null) return;
    if (!loaded.current) {
      loaded.current = true;
      return;
    }
    setSaveState('saving');
    const timer = window.setTimeout(async () => {
      const ok = await saveAll(list);
      setSaveState(ok ? 'saved' : 'failed');
      if (!ok) say(tRef.current(COPY.storageFailed));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [list, say]);

  const go = (id: string | null, sectionId?: string, entryIndex?: number) => {
    const target = sectionId ? '?' + new URLSearchParams({ section: sectionId, entry: String(entryIndex ?? 0) }) : '';
    location.hash = id ? '#/edit/' + id + target : '#/';
    window.scrollTo(0, 0);
  };
  const goReview = (id?: string) => {
    location.hash = id ? '#/review/' + id : '#/review';
    window.scrollTo(0, 0);
  };

  const create = useCallback((resume: Resume, name: string, open = true, extra?: Pick<StoredResume, 'masterId' | 'target' | 'jobAdvert' | 'quickStep'>) => {
    const item: StoredResume = { id: newId(), name, updatedAt: Date.now(), resume, ...extra };
    setList((l) => [item, ...(l ?? [])]);
    if (open) go(item.id);
    return item.id;
  }, []);
  const update = useCallback(
    (id: string, patch: Partial<Pick<StoredResume, 'name' | 'resume' | 'quickStep' | 'jobAdvert'>>) => {
      setList((l) =>
        (l ?? []).map((r) => (r.id === id ? { ...r, ...patch, updatedAt: Date.now() } : r)),
      );
    },
    [],
  );
  const remove = useCallback(
    (id: string) => setList((l) => (l ?? []).filter((r) => r.id !== id)),
    [],
  );

  if (list === null) return <p className="p-8 text-muted">{t('Loading your resumes…')}</p>;

  if (reviewId !== null) {
    return <Review key={reviewId} list={list} initialId={reviewId || null} onNavigate={(view) => { setHomeView(view); go(null); }} onCreate={create} onUpdate={update} onEdit={go} />;
  }

  const current = openId ? list.find((r) => r.id === openId) : undefined;
  if (openId && !current) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:px-8">
        <div className="card p-5 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t('This resume is not on this device')}
          </h1>
          <p className="mt-3 text-muted">
            {t(
              'It may have been deleted, or made in another browser. Resumes are kept in the browser they were made in.',
            )}
          </p>
          <Button
            variant="primary"
            className="mt-6 w-full whitespace-normal sm:w-auto"
            onClick={() => go(null)}
          >
            {t('Back to My resumes')}
          </Button>
        </div>
      </div>
    );
  }
  const editTarget = new URLSearchParams(location.hash.split('?')[1]);
  return current ? (
    <Editor
      key={current.id}
      item={current}
      saveState={saveState}
      onChange={(patch) => update(current.id, patch)}
      onBack={() => go(null)}
      onReview={() => goReview(current.id)}
      initialSection={editTarget.get('section')}
      initialEntry={Number(editTarget.get('entry'))}
    />
  ) : (
    <Home list={list} onCreate={create} onOpen={go} onRemove={remove} onReview={goReview} initialView={homeView} />
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}
