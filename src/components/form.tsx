import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type CollisionDetection, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, GripVertical, Minus, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useT } from '@/i18n';
import { useToast } from '@/lib/toast';

/* The form pieces the editor is built from: a labelled field, a collapsible panel, lists you can drag into order. */

export function Field({ label, value, onChange, hint, placeholder, multiline, rows = 3, type = 'text', autoComplete = 'off', className }: {
  label: string; value: string; onChange: (v: string) => void; hint?: string; /** grey example text; never saved */ placeholder?: string; multiline?: boolean; rows?: number; type?: string; /** lets the phone offer the person's own details */ autoComplete?: string; className?: string;
}) {
  const id = useId();
  const describedBy = hint ? id + '-h' : undefined;
  return (
    <div className={cn('grid gap-1', className)}>
      <Label htmlFor={id}>{label}</Label>
      {hint ? <p id={id + '-h'} className="text-sm text-muted">{hint}</p> : null}
      {multiline
        ? <Textarea id={id} rows={rows} value={value} placeholder={placeholder} aria-describedby={describedBy} onChange={(e) => onChange(e.target.value)} />
        : <Input id={id} type={type} autoComplete={autoComplete} placeholder={placeholder} value={value} aria-describedby={describedBy} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

/** Short fields that belong together: side by side when there is room, inputs lined up even if only one has a hint. */
export function Pair({ children }: { children: ReactNode }) {
  return <div className="@container"><div className="grid grid-cols-1 items-end gap-3.5 @[22rem]:grid-cols-2">{children}</div></div>;
}

/* ---------- Drag to reorder ---------- */

export function moved<T>(items: T[], from: number, to: number): T[] {
  const next = items.slice();
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

/* Compares the leading edge, not the centre: an open row is far taller than its neighbours, so its centre would never pass theirs */
const closestEdge: CollisionDetection = ({ active, collisionRect, droppableRects, droppableContainers }) => {
  const start = droppableRects.get(active.id);
  const edge = start && collisionRect.top > start.top ? 'bottom' : 'top';
  return droppableContainers.flatMap(({ id }) => {
    const rect = droppableRects.get(id);
    return rect ? [{ id, data: { value: Math.abs(rect[edge] - collisionRect[edge]) } }] : [];
  }).sort((a, b) => a.data.value - b.data.value);
};

/** Wraps a vertical list whose rows can be dragged by their handle (mouse, touch, or keyboard: Space, arrows, Space). */
export function Sortable({ ids, onMove, children }: { ids: string[]; onMove: (from: number, to: number) => void; children: ReactNode }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const end = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = ids.indexOf(String(e.active.id));
    const to = ids.indexOf(String(e.over.id));
    if (from >= 0 && to >= 0) onMove(from, to);
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestEdge} modifiers={[restrictToVerticalAxis, restrictToParentElement]} onDragEnd={end}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>{children}</SortableContext>
    </DndContext>
  );
}

const HandleContext = createContext<{ attributes: object; listeners: object | undefined; setActivator: (el: HTMLElement | null) => void } | null>(null);

/** One draggable row. Put a <DragHandle /> somewhere inside it. */
export function SortableRow({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn(className, isDragging && 'relative z-10 rounded-lg bg-paper shadow-pop')}>
      <HandleContext.Provider value={{ attributes, listeners, setActivator: setActivatorNodeRef }}>{children}</HandleContext.Provider>
    </div>
  );
}

export function DragHandle({ what }: { what: string }) {
  const t = useT();
  const ctx = useContext(HandleContext);
  if (!ctx) return null;
  const { attributes, listeners, setActivator } = ctx;
  return (
    <button type="button" ref={setActivator} {...attributes} {...listeners} aria-label={t('Drag to move {what}', { what })} title={t('Drag to reorder')}
      className="relative flex size-9 pointer-coarse:size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-muted after:absolute after:left-1/2 after:top-1/2 after:size-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] hover:bg-tint hover:text-ink active:cursor-grabbing">
      <GripVertical className="size-5" />
    </button>
  );
}

/* ---------- Panels and lists ---------- */

/** A quiet "show more" switch for fields most people leave alone. Open at the start only when asked. */
export function More({ label, defaultOpen = false, children }: { label: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="flex min-h-11 items-center gap-2 rounded-md text-left text-sm font-semibold text-muted hover:text-ink">
        <ChevronDown className={cn('size-4 shrink-0 transition-transform motion-reduce:transition-none', open && 'rotate-180')} aria-hidden />
        {label}
      </button>
      <div id={id} hidden={!open} className="grid grid-cols-1 gap-3.5 pt-2">{open ? children : null}</div>
    </div>
  );
}

/** One entry of a list (a job, a link): a hairline row that opens in place. */
function Panel({ index, title, children, defaultOpen, actions, handle, onOpen }: {
  index: number; title: string; children: ReactNode; defaultOpen: boolean; actions: ReactNode; handle: ReactNode; onOpen?: () => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div data-entry={index} className="scroll-mt-20 border-b border-rule">
      <div className="flex items-center gap-0.5">
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => { setOpen(!open); if (!open) onOpen?.(); }}
          className={cn('flex -ml-1 min-h-12 min-w-0 flex-1 items-center gap-2 rounded-md pl-1 text-left text-base hover:bg-paper', open ? 'font-bold' : 'font-medium')}>
          {open ? <Minus className="size-4 shrink-0 text-muted" aria-hidden /> : <Plus className="size-4 shrink-0 text-muted" aria-hidden />}
          <span className="truncate">{title}</span>
        </button>
        {actions}
        {handle}
      </div>
      <div id={id} hidden={!open} className="grid grid-cols-1 gap-3.5 pb-8 pt-1">{open ? children : null}</div>
    </div>
  );
}

/** One row of the editor's list: press the title to open its form below. Remove and the drag handle sit after it, so titles line up with the fields below. */
export function AccordionRow({ id, title, status, open, onToggle, handle, actions, children }: {
  id: string; title: string; status: string; open: boolean; onToggle: () => void; handle?: ReactNode; actions?: ReactNode; children: ReactNode;
}) {
  const panel = useId();
  return (
    <div id={id} className="scroll-mt-20 border-b border-rule">
      <div className="flex items-center gap-0.5 py-1">
        <h2 className="flex min-w-0 flex-1">
          <button type="button" aria-expanded={open} aria-controls={panel} onClick={onToggle} className="-ml-1 flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-2 text-left hover:bg-paper">
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate font-bold', open && 'text-xl')}>{title}</span>
              <span className="block truncate text-sm font-normal text-muted">{status}</span>
            </span>
            <ChevronDown className={cn('size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none', open && 'rotate-180')} aria-hidden />
          </button>
        </h2>
        {actions}
        {handle}
      </div>
      <div id={panel} data-body hidden={!open} className="grid grid-cols-1 gap-3.5 pb-6 pt-2">{open ? children : null}</div>
    </div>
  );
}

export function RemoveButton({ what, onRemove, quiet }: { what: string; onRemove: () => void; quiet?: boolean }) {
  const t = useT();
  return <Button variant="ghost" size="icon" className={quiet ? 'text-muted hover:text-ink' : undefined} aria-label={t('Remove {what}', { what })} onClick={onRemove}><Trash2 /></Button>;
}

/** A list you can add to, drag into order and remove from: jobs, projects, links, skill groups… */
export function ListEditor<T>({ items, onChange, noun, label, blank, children, initialIndex = -1, onOpen }: {
  items: T[]; onChange: (items: T[]) => void; noun: string; label: (item: T) => string; blank: () => T;
  children: (item: T, set: (patch: Partial<T>) => void) => ReactNode;
  initialIndex?: number;
  /** The person opened an entry */ onOpen?: (index: number) => void;
}) {
  const t = useT();
  const say = useToast();
  /* Undo restores into the list as it is now, not as it was when the item was removed */
  const live = useRef({ items, onChange });
  useEffect(() => { live.current = { items, onChange }; });
  /* Remount panels when the order or count changes so each keeps the right open state */
  const [stamp, setStamp] = useState(0);
  const [justAdded, setJustAdded] = useState(initialIndex);
  const change = (next: T[], added = -1) => { setJustAdded(added); setStamp((s) => s + 1); onChange(next); };
  const ids = items.map((_, i) => `${stamp}-${i}`);
  return (
    <div className="grid grid-cols-1 gap-2">
      <div>
      <Sortable ids={ids} onMove={(from, to) => change(moved(items, from, to))}>
        {items.map((item, i) => {
          const name = label(item) || t('New {noun}', { noun: t(noun) });
          return (
            <SortableRow key={ids[i]} id={ids[i]}>
              <Panel
                index={i}
                onOpen={() => onOpen?.(i)}
                title={name}
                defaultOpen={i === justAdded}
                handle={<DragHandle what={name} />}
                actions={<RemoveButton what={name} onRemove={() => {
                  const gone = item;
                  change(items.filter((_, j) => j !== i));
                  say(t('Removed “{name}”', { name }), { action: { label: t('Undo'), onClick: () => {
                    const now = live.current.items.slice(); const at = Math.min(i, now.length);
                    now.splice(at, 0, gone); setJustAdded(at); setStamp((n) => n + 1); live.current.onChange(now);
                  } }, duration: 8000 });
                }} />}
              >
                {children(item, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))))}
              </Panel>
            </SortableRow>
          );
        })}
      </Sortable>
      </div>
      <div><Button size="sm" onClick={() => change([...items, blank()], items.length)}><Plus />{t('Add {noun}', { noun: t(noun) })}</Button></div>
    </div>
  );
}

/** Bullet points, one box each. Enter adds the next one; pasting several lines makes several bullets. */
export function BulletsEditor({ label, hint, placeholder, items: stored, onChange, showFirst = false }: { label: string; hint?: string; placeholder?: string; items: string[]; onChange: (items: string[]) => void; showFirst?: boolean }) {
  const t = useT();
  const say = useToast();
  const items = showFirst && !stored.length ? [''] : stored;
  const starter = items !== stored;
  const live = useRef({ items, onChange });
  useEffect(() => { live.current = { items, onChange }; });
  const [stamp, setStamp] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const ids = items.map((_, i) => `${stamp}-${i}`);
  const restamp = (next: string[]) => { setStamp((s) => s + 1); onChange(next); };
  const focus = (i: number) => box.current?.querySelectorAll('textarea')[i]?.focus();
  /* Draw the new box before moving the cursor, so fast typing never lands in the old one */
  const addAfter = (i: number) => { const next = items.slice(); next.splice(i + 1, 0, ''); flushSync(() => onChange(next)); focus(i + 1); };
  return (
    <div className="grid grid-cols-1 gap-1.5" ref={box}>
      <p className="text-[15px] font-semibold">{label}</p>
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      <Sortable ids={ids} onMove={(from, to) => restamp(moved(items, from, to))}>
        {items.map((text, i) => (
          <SortableRow key={ids[i]} id={ids[i]} className="flex items-start gap-0.5">
            <Textarea
              rows={1}
              enterKeyHint="next"
              value={text}
              placeholder={placeholder}
              aria-label={t('Bullet {n}', { n: i + 1 })}
              className={cn('[field-sizing:content]', starter ? 'min-h-11' : 'min-h-20 pointer-coarse:min-h-22')}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addAfter(i); }
                if (e.key === 'Backspace' && text === '' && !starter) { e.preventDefault(); flushSync(() => restamp(items.filter((_, j) => j !== i))); if (i > 0) focus(i - 1); }
              }}
              onPaste={(e) => {
                const rows = e.clipboardData.getData('text').split(/\r?\n/).map((r) => r.replace(/^\s*[-•*·]\s*/, '').trim()).filter(Boolean);
                if (rows.length < 2) return;
                e.preventDefault();
                const next = items.slice();
                next.splice(i, text === '' ? 1 : 0, ...rows);
                restamp(next);
              }}
            />
            {/* Stacked beside the box, so the text keeps the width on a phone */}
            {!starter && <div className="flex shrink-0 flex-col items-center"><DragHandle what={t('bullet {n}', { n: i + 1 })} /><RemoveButton what={t('bullet {n}', { n: i + 1 })} onRemove={() => {
              restamp(items.filter((_, j) => j !== i));
              say(t('Removed bullet {n}', { n: i + 1 }), { action: { label: t('Undo'), onClick: () => {
                const now = live.current.items.slice(); now.splice(Math.min(i, now.length), 0, text); setStamp((n) => n + 1); live.current.onChange(now);
              } }, duration: 8000 });
            }} /></div>}
          </SortableRow>
        ))}
      </Sortable>
      {!starter && <div><Button size="sm" variant="ghost" onClick={() => addAfter(items.length - 1)}><Plus />{t('Add bullet')}</Button></div>}
    </div>
  );
}

/** Pick, preview and remove one picture. */
export function ImageField({ label, hint, value, onPick, onRemove, shape = 'square' }: {
  label: string; hint?: string; value: string; onPick: (file: File) => void; onRemove: () => void; shape?: 'square' | 'portrait' | 'wide';
}) {
  const t = useT();
  const id = useId();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        {value ? <img src={value} alt="" className={cn('rounded-md border border-rule bg-sheet', shape === 'square' ? 'size-14 object-contain p-0.5' : shape === 'portrait' ? 'aspect-[4/5] w-24 object-cover' : 'max-h-28 w-40 object-contain')} /> : null}
        <input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/gif"
          className="min-w-0 max-w-full text-[15px] file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-md file:border file:border-solid file:border-field file:bg-paper file:px-4 file:font-semibold file:text-ink hover:file:border-ink hover:file:bg-tint"
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onPick(file); }} />
        {value ? <Button size="sm" onClick={onRemove}>{t('Remove')}</Button> : null}
      </div>
    </div>
  );
}
