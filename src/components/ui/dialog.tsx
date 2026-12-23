import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/i18n';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({ className, children, title, description, ...props }: Omit<DialogPrimitive.DialogContentProps, 'title'> & { title: string; description?: string }) {
  const t = useT();
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fade fixed inset-0 z-50 bg-scrim/60" />
      <DialogPrimitive.Content
        className={cn('sheet fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-xl bg-paper p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-pop sm:inset-0 sm:m-auto sm:h-fit sm:w-[min(640px,calc(100vw-32px))] sm:rounded-xl sm:p-6', className)}
        {...props}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <DialogPrimitive.Title className="text-xl font-bold tracking-tight sm:text-2xl">{title}</DialogPrimitive.Title>
            {description ? <DialogPrimitive.Description className="mt-1 text-[15px] text-muted">{description}</DialogPrimitive.Description> : null}
          </div>
          <DialogPrimitive.Close className="grid size-10 shrink-0 place-items-center rounded-sm hover:bg-tint pointer-coarse:size-11" aria-label={t('Close')}>
            <X className="size-5" />
          </DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
