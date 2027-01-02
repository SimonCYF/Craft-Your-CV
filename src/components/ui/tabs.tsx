import type { ComponentType, KeyboardEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: ComponentType;
  badge?: ReactNode;
}

/* One segmented control for the whole app. Arrow keys move between tabs; every tab is 44px or taller. */
const LOOK = {
  /** Side by side; scrolls sideways when the labels do not fit */
  box: {
    list: 'no-scrollbar flex gap-1 overflow-x-auto',
    tab: 'flex-1 px-3.5 text-[15px]',
  },
  /** Two by two on phones, so no tab hides off-screen; one row when there is room */
  grid: {
    list: 'grid grid-cols-2 gap-1 sm:flex sm:flex-wrap',
    tab: 'px-2 text-[15px] max-sm:min-w-0 max-sm:whitespace-normal sm:flex-1 sm:px-3.5',
  },
  /** Equal widths with the icon above the label */
  stack: {
    list: 'grid auto-cols-fr grid-flow-col gap-1',
    tab: 'flex-col gap-0.5 px-1 py-1 text-sm',
  },
} as const;

export function Tabs<T extends string>({ items, value, onChange, label, variant = 'box', className }: {
  items: readonly TabItem<T>[]; value: T; onChange: (id: T) => void; label: string; variant?: keyof typeof LOOK; className?: string;
}) {
  const look = LOOK[variant];
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (items.findIndex((i) => i.id === value) + step + items.length) % items.length;
    onChange(items[next].id);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={cn('rounded-lg bg-rule/70 p-1', look.list, className)}>
      {items.map(({ id, label: name, icon: Icon, badge }) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} tabIndex={value === id ? 0 : -1}
          onClick={(e) => { onChange(id); e.currentTarget.scrollIntoView?.({ inline: 'center', block: 'nearest' }); }}
          className={cn('flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-md font-semibold transition-colors focus-visible:-outline-offset-3 [&_svg]:size-4', look.tab,
            value === id ? 'bg-ink text-paper' : 'text-muted hover:bg-paper hover:text-ink')}>
          {Icon ? <Icon /> : null}
          {name}
          {badge ? <span className={cn('ml-2 rounded-full px-2 text-sm', value === id ? 'bg-accent text-on-accent' : 'bg-paper text-ink')}>{badge}</span> : null}
        </button>
      ))}
    </div>
  );
}
