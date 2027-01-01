import { useRef, type ReactNode } from 'react';
import {
  ClipboardCheck,
  FolderOpen,
  LayoutDashboard,
  LayoutTemplate,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useSidebar } from '@/components/useSidebar';
import { COPY } from '@/copy';
import { LanguageSelect, useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

export type View = 'overview' | 'templates' | 'mine';

const NAV = [
  { id: 'overview', icon: LayoutDashboard, label: 'Home', tab: 'Home', hint: 'Start here' },
  { id: 'templates', icon: LayoutTemplate, label: 'Craft a resume', tab: 'Craft', hint: 'Upload, paste or start fresh' },
  { id: 'mine', icon: FolderOpen, label: 'My resumes', tab: 'My resumes', hint: 'Nothing saved yet' },
  { id: 'review', icon: ClipboardCheck, label: 'Review a resume', tab: 'Review', hint: 'Score, fix, match a job' },
] as const;

interface Props {
  current: View | 'review';
  savedCount: number;
  onNavigate: (to: View | 'review') => void;
  /** Phone tab bar. Off where the page has its own bottom bar. */
  bottomNav?: boolean;
  children: ReactNode;
}

/** Sidebar, phone top bar and tab bar around one page container, shared by every main page. */
export function AppShell({ current, savedCount, onNavigate, bottomNav = true, children }: Props) {
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelToggleRef = useRef<HTMLButtonElement>(null);
  const sb = useSidebar(toggleRef, panelToggleRef);
  const { t } = useI18n();
  const tabBar = bottomNav && !sb.desktop;
  const run = (id: View | 'review') => {
    onNavigate(id);
    if (sb.panelOpen) sb.close();
  };

  return (
    <div
      className={`flex min-h-dvh flex-col bg-tint lg:grid motion-safe:lg:transition-[grid-template-columns] motion-safe:lg:duration-200 ${sb.rail ? 'lg:grid-cols-[64px_minmax(0,1fr)]' : 'lg:grid-cols-[272px_minmax(0,1fr)]'}`}
    >
      {!sb.desktop && (
        <div className="on-ink flex items-center gap-3 bg-ink px-2 py-1 text-paper">
          <button
            ref={toggleRef}
            type="button"
            aria-label={t('Expand sidebar')}
            aria-expanded={sb.panelOpen}
            aria-controls="home-sidebar"
            onClick={sb.open}
            className="inline-flex size-11 items-center justify-center rounded-md hover:bg-ink-hover"
          >
            <Menu className="size-5" aria-hidden />
          </button>
          <p className="text-lg font-extrabold">
            <span className="text-accent">CV</span> {COPY.appName}
          </p>
        </div>
      )}
      {sb.panelOpen && (
        <div
          data-testid="sidebar-scrim"
          aria-hidden
          className="fixed inset-0 z-30 bg-scrim/60 lg:hidden"
          onClick={sb.close}
        />
      )}
      <aside
        id="home-sidebar"
        className={`on-ink overflow-hidden bg-ink text-paper lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col ${sb.panelOpen ? 'max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:flex max-lg:w-72 max-lg:max-w-[85vw] max-lg:flex-col max-lg:overflow-y-auto' : 'max-lg:hidden'}`}
        aria-label={t('Home menu')}
      >
        <div
          className={`flex items-center justify-between gap-2 px-3 pt-4 ${sb.rail ? 'lg:flex-col lg:px-2' : 'lg:px-4 lg:pt-5'}`}
        >
          <p className="text-lg font-extrabold">
            <span className="text-accent">CV</span>
            <span className={sb.rail ? 'hidden' : ''}> {COPY.appName}</span>
          </p>
          <button
            ref={panelToggleRef}
            type="button"
            aria-label={t(sb.rail ? 'Expand sidebar' : 'Collapse sidebar')}
            aria-expanded={sb.desktop ? !sb.collapsed : true}
            aria-controls="home-sidebar"
            onClick={() => (sb.desktop ? sb.setCollapsed(!sb.collapsed) : sb.close())}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-ink-hover"
          >
            {sb.rail ? (
              <PanelLeftOpen className="size-5" aria-hidden />
            ) : (
              <PanelLeftClose className="size-5" aria-hidden />
            )}
          </button>
        </div>
        <nav
          className={`flex flex-col gap-1 px-3 py-3 lg:mt-2 lg:flex-1 ${sb.rail ? 'lg:px-2' : ''}`}
        >
          {NAV.map((n) => {
            const on = n.id === current;
            const label = t(n.label);
            return (
              <button
                key={n.id}
                type="button"
                aria-current={on ? 'page' : undefined}
                aria-label={sb.rail ? label : undefined}
                title={sb.rail ? label : undefined}
                onClick={() => run(n.id)}
                className={`flex min-h-12 shrink-0 items-center gap-3 rounded-md px-3 text-left transition-colors duration-150 ${sb.rail ? 'justify-center px-0' : ''} ${on ? 'bg-accent text-on-accent' : 'hover:bg-ink-hover'}`}
              >
                <n.icon className="size-5 shrink-0" aria-hidden />
                <span className={`min-w-0 ${sb.rail ? 'hidden' : ''}`}>
                  <span className="block font-bold">{label}</span>
                  <span
                    className={`truncate text-sm block ${on ? 'text-on-accent' : 'text-on-ink-muted'}`}
                  >
                    {n.id === 'mine' && savedCount
                      ? t('{n} saved', { n: savedCount })
                      : t(n.hint)}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
        <div className={`px-3 pb-4 pt-2 lg:px-4 ${sb.rail ? 'hidden' : ''}`}>
          <LanguageSelect className="min-h-11 w-full rounded-md border border-paper/30 bg-ink px-2 text-[15px] font-semibold text-paper" />
          <ThemeToggle className="mt-2 w-full" />
        </div>
        <div className={`px-5 pb-5 text-sm text-on-ink-muted ${sb.rail ? 'hidden' : ''}`}>
          <p>{t('No sign-up. No tracking. Your CVs are saved on your device. Text is sent only when you use AI.')}</p>
          <p className="mt-2">
            {t('Need help?')}{' '}
            <a className="underline" href={`mailto:${COPY.contactEmail}`}>
              {COPY.contactEmail}
            </a>
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col" inert={sb.panelOpen || undefined}>
        <main
          className={cn(
            'mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 sm:px-6 lg:px-8 lg:py-8',
            // A page with its own sticky bottom bar needs that bar flush with the screen edge
            !bottomNav && 'max-lg:pb-0',
            tabBar && 'pb-[calc(7rem+env(safe-area-inset-bottom))]',
          )}
        >
          {children}
        </main>
        {tabBar && (
          <nav
            aria-label={t('Home menu')}
            className="pb-safe fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-rule bg-paper px-1 pt-1"
          >
            {NAV.map(({ id, icon: Icon, tab: label }) => {
              const on = id === current;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={on ? 'page' : undefined}
                  onClick={() => run(id)}
                  className={`flex min-h-12 min-w-0 flex-col items-center gap-0.5 rounded-md px-0.5 py-1 text-xs leading-tight ${on ? 'font-bold' : 'text-muted'}`}
                >
                  <span className={`rounded-full px-4 py-1 ${on ? 'bg-accent' : ''}`}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="line-clamp-2 w-full break-words">{t(label)}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}
