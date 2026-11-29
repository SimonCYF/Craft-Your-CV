import type { ComponentType, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: ComponentType;
  badge?: ReactNode;
}

/* One tab row for the whole app. role="tablist"/"tab"/aria-selected; every tab is 44px or taller. */
const LOOK = {
  /** Underlined, full width: switches panes */
  underline: {
    list: 'flex border-b border-rule bg-paper',
    tab: 'min-h-12 flex-1 border-b-[3px] font-bold',
    on: 'border-ink',
    off: 'border-transparent text-muted',
  },
  /** Boxed buttons that wrap */
  box: {
    list: 'flex flex-wrap gap-2',
    tab: 'min-h-11 rounded-sm border-2 px-4 font-bold',
    on: 'border-ink bg-ink text-paper',
    off: 'border-ink bg-paper hover:bg-tint',
  },
  /** Equal-width boxes with an icon above the label */
  stack: {
    list: 'grid grid-cols-3 gap-1',
    tab: 'flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-sm border-2 text-sm font-bold [&_svg]:size-4',
    on: 'border-ink bg-ink text-paper',
    off: 'border-rule bg-paper hover:border-ink',
  },
} as const;

export function Tabs<T extends string>({ items, value, onChange, label, variant = 'box', className }: {
  items: readonly TabItem<T>[]; value: T; onChange: (id: T) => void; label: string; variant?: keyof typeof LOOK; className?: string;
}) {
  const look = LOOK[variant];
  return (
    <div role="tablist" aria-label={label} className={cn(look.list, className)}>
      {items.map(({ id, label: name, icon: Icon, badge }) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}
          className={cn(look.tab, value === id ? look.on : look.off)}>
          {Icon ? <Icon /> : null}
          {name}
          {badge ? <span className={cn('ml-2 rounded-sm px-1.5 text-sm', value === id ? 'bg-accent text-on-accent' : 'bg-ink text-paper')}>{badge}</span> : null}
        </button>
      ))}
    </div>
  );
}
