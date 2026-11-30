"use client";

import { useEffect } from "react";
import { create } from "zustand";

/**
 * "Leave this page?" for full-page forms. The page's form registers whether
 * it has unsaved changes with `useLeaveGuard(dirty)`; links, the sidebar,
 * Cancel buttons and browser Back go through `guardedNavigate`, which asks
 * first while the form is dirty. `LeaveGuardHost` (in the main layout)
 * renders the question and handles links, Back and tab close.
 */
type LeaveGuardState = {
  dirty: boolean;
  /** True while LeaveGuardHost's extra history entry (for Back) is in place. */
  armed: boolean;
  /** Navigation waiting for the user's answer. */
  pending: (() => void) | null;
  setDirty: (dirty: boolean) => void;
  guardedNavigate: (action: () => void) => void;
  confirmLeave: () => void;
  cancelLeave: () => void;
};

export const useLeaveGuardStore = create<LeaveGuardState>((set, get) => ({
  dirty: false,
  armed: false,
  pending: null,
  setDirty: (dirty) => set({ dirty }),
  guardedNavigate: (action) => {
    if (get().dirty) set({ pending: action });
    else action();
  },
  confirmLeave: () => {
    const action = get().pending;
    set({ pending: null, dirty: false });
    action?.();
  },
  cancelLeave: () => set({ pending: null }),
}));

/** Runs `action` now, or after the user agrees to discard unsaved changes. */
export function guardedNavigate(action: () => void) {
  useLeaveGuardStore.getState().guardedNavigate(action);
}

type Router = { push: (href: string) => void; replace: (href: string) => void };

/**
 * Leaves the page without asking (after a save, or once the user agreed).
 * Reuses the Back-guard history entry when there is one, so Back from the
 * next page returns here rather than to a duplicate.
 */
export function leavePage(router: Router, href: string) {
  const { armed } = useLeaveGuardStore.getState();
  useLeaveGuardStore.setState({ dirty: false, armed: false });
  if (armed) router.replace(href);
  else router.push(href);
}

/** Registers the page form's unsaved-changes state while it is mounted. */
export function useLeaveGuard(dirty: boolean) {
  const setDirty = useLeaveGuardStore((s) => s.setDirty);
  useEffect(() => {
    setDirty(dirty);
  }, [dirty, setDirty]);
  useEffect(() => () => setDirty(false), [setDirty]);
}
