import { Moon, Sun } from 'lucide-react';
import { useT } from '@/i18n';
import { useTheme, type Theme } from '@/lib/theme';
import { Button } from '@/components/ui/button';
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
    <div role="group" aria-label={t('Theme')} className={cn('grid grid-cols-2 gap-1', className)}>
      {OPTIONS.map(({ id, label, icon: Icon }) => (
        <Button key={id} size="sm" variant={theme === id ? 'accent' : 'outline'} aria-pressed={theme === id}
          className={cn('px-1.5', theme !== id && 'border-paper text-paper hover:bg-paper hover:text-ink')} onClick={() => setTheme(id)}>
          <Icon aria-hidden />{t(label)}
        </Button>
      ))}
    </div>
  );
}
