import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

export type ToastOptions = {
  /** A button shown in the toast, e.g. Undo. Pressing it runs onClick and closes the toast. */
  action?: { label: string; onClick: () => void };
  /** Milliseconds before the toast hides. Default 4500, or 8000 when there is an action. */
  duration?: number;
};
export type Say = (message: string, options?: ToastOptions) => void;

const ToastContext = createContext<Say>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const [action, setAction] = useState<ToastOptions['action']>();
  const [visible, setVisible] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const say = useCallback<Say>((m, options) => {
    setMessage(m);
    setAction(options?.action);
    setVisible(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setVisible(false), options?.duration ?? (options?.action ? 8000 : 4500));
  }, []);
  const press = () => {
    action?.onClick();
    window.clearTimeout(timer.current);
    setVisible(false);
  };
  return (
    <ToastContext.Provider value={say}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className={`on-ink fixed bottom-6 left-1/2 w-max max-lg:bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-4 rounded-lg bg-ink px-4 py-3 shadow-pop font-semibold text-paper transition-opacity duration-300 ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      >
        <span>{message}</span>
        {action && visible && (
          <button type="button" onClick={press} className="min-h-11 rounded-sm px-2 font-bold text-accent">
            {action.label}
          </button>
        )}
      </div>
    </ToastContext.Provider>
  );
}
