import { Moon, Sun } from 'lucide-react';
import { useT } from '@/i18n';
import { useTheme, type Theme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const OPTIONS: { id: Theme; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

/** Light / Dark. Light is the default. */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useT();
  const [theme, setTheme] = useTheme();
  return (
    <div role="group" aria-label={t('Theme')} className={cn('grid grid-cols-2 gap-1 rounded-md bg-ink-hover p-1', className)}>
      {OPTIONS.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" aria-pressed={theme === id} onClick={() => setTheme(id)}
          className={cn('flex min-h-9 items-center justify-center gap-2 rounded-sm text-sm font-semibold transition-colors pointer-coarse:min-h-11', theme === id ? 'bg-paper text-ink' : 'text-on-ink-muted hover:text-paper')}>
          <Icon className="size-4" aria-hidden />{t(label)}
        </button>
      ))}
    </div>
  );
}
