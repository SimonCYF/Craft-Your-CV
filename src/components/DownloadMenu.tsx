import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n';

/** One way to get the resume out. Add an entry to the list you pass in to offer another format. */
export interface DownloadFormat { id: string; label: string; icon: ReactNode; onSelect: () => void }

/** A "Download" button that opens a small menu of formats. Arrow keys move, Enter picks, Escape or a click outside closes. */
export function DownloadMenu({ formats }: { formats: DownloadFormat[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const items = () => Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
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
      <Button size="sm" variant="accent" className="border-accent" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } }}>
        <Download />{t('Download')}<ChevronDown />
      </Button>
      {open ? (
        <div id={menuId} role="menu" aria-label={t('Download')} className="absolute right-0 top-full z-40 mt-1 grid min-w-48 rounded-sm border-2 border-ink bg-paper py-1 text-ink">
          {formats.map((f) => (
            <button key={f.id} type="button" role="menuitem" tabIndex={-1}
              onClick={() => { close(true); f.onSelect(); }}
              className="flex min-h-11 items-center gap-2 px-3 text-left text-[15px] font-semibold hover:bg-tint focus-visible:bg-tint">
              <span aria-hidden className="[&_svg]:size-4">{f.icon}</span>{f.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
