import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n';

/** One way to get the resume out. Add an entry to the list you pass in to offer another format. */
export interface DownloadFormat { id: string; label: string; icon: ReactNode; onSelect: () => void }

/** A button (by default "Download") that opens a small menu. Arrow keys move, Enter picks, Escape or a click outside closes. */
export function DownloadMenu({ formats, label, icon, variant = 'accent', iconOnly }: {
  formats: DownloadFormat[]; label?: string; icon?: ReactNode; variant?: 'accent' | 'ghost'; iconOnly?: boolean;
}) {
  const t = useT();
  const name = label ?? t('Download');
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const items = () => Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    /* A menu opened low on the page scrolls into view, clear of the phone tab bar */
    root.current?.querySelector('[role="menu"]')?.scrollIntoView?.({ block: 'nearest' });
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const close = (refocus: boolean) => { setOpen(false); if (refocus) root.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus(); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    if (e.key === 'Tab') { setOpen(false); return; }
    const list = items(); const at = list.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => { e.preventDefault(); list[(n + list.length) % list.length]?.focus(); };
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at < 0 ? -1 : at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(-1);
  };

  return (
    <div ref={root} className="relative" onKeyDown={onKeyDown}>
      <Button size={iconOnly ? 'icon' : 'sm'} variant={variant} className={iconOnly ? undefined : 'max-sm:size-11 max-sm:px-0'}
        aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} title={iconOnly ? name : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } }}>
        {icon ?? <Download />}<span className={iconOnly ? 'sr-only' : 'max-sm:sr-only'}>{name}</span>{iconOnly ? null : <ChevronDown className="max-sm:hidden" />}
      </Button>
      {open ? (
        <div id={menuId} role="menu" aria-label={name} className="absolute right-0 top-full z-40 mt-2 grid w-max min-w-52 max-w-[calc(100vw-1rem)] rounded-lg border border-rule bg-paper p-1 text-ink shadow-pop">
          {formats.map((f) => (
            <button key={f.id} type="button" role="menuitem" tabIndex={-1}
              onClick={() => { close(true); f.onSelect(); }}
              className="flex min-h-11 items-center gap-2 rounded-md px-3 text-left text-[15px] font-semibold hover:bg-tint focus-visible:bg-tint">
              <span aria-hidden className="[&_svg]:size-4">{f.icon}</span>{f.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
