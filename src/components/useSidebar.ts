import { useCallback, useEffect, useState, type RefObject } from 'react';

export const SIDEBAR_KEY = 'cyv-sidebar';
const DESKTOP = '(min-width: 1024px)';

function readCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === 'collapsed';
  } catch {
    return false;
  }
}
function useDesktop() {
  const get = () => typeof window.matchMedia !== 'function' || window.matchMedia(DESKTOP).matches;
  const [on, setOn] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(DESKTOP);
    const h = () => setOn(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  return on;
}

/** Desktop: expanded or a narrow icon rail (remembered). Small screens: a closed-by-default overlay panel. */
export function useSidebar(
  toggleRef: RefObject<HTMLElement | null>,
  panelToggleRef: RefObject<HTMLElement | null>,
) {
  const desktop = useDesktop();
  const [collapsed, setCollapsedState] = useState(readCollapsed);
  const [open, setOpen] = useState(false);

  const setCollapsed = useCallback((v: boolean) => {
    setCollapsedState(v);
    try {
      localStorage.setItem(SIDEBAR_KEY, v ? 'collapsed' : 'expanded');
    } catch {
      /* not remembered */
    }
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    toggleRef.current?.focus();
  }, [toggleRef]);
  const panelOpen = open && !desktop;

  useEffect(() => {
    if (panelOpen) panelToggleRef.current?.focus();
  }, [panelOpen, panelToggleRef]);
  useEffect(() => {
    if (!panelOpen) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [panelOpen, close]);

  const state = {
    desktop,
    rail: desktop && collapsed,
    collapsed,
    setCollapsed,
    panelOpen,
    open: () => setOpen(true),
    close,
  };
  return state;
}
