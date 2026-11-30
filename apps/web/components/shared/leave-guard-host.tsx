"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { leavePage, useLeaveGuardStore } from "@/stores/use-leave-guard";

const setArmed = (armed: boolean) => useLeaveGuardStore.setState({ armed });

/**
 * Mounted once in the main layout. While a page form has unsaved changes:
 * - in-app links ask before leaving (a capture-phase click listener runs
 *   before Next's <Link> handler);
 * - browser Back asks (a duplicate history entry absorbs the first Back);
 * - closing or reloading the tab shows the browser's own prompt.
 */
export function LeaveGuardHost() {
  const router = useRouter();
  const dirty = useLeaveGuardStore((s) => s.dirty);
  const pending = useLeaveGuardStore((s) => s.pending);
  const { guardedNavigate, confirmLeave, cancelLeave } =
    useLeaveGuardStore.getState();

  // Links.
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (!useLeaveGuardStore.getState().dirty) return;
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      ) {
        return; // same page (e.g. a #hash link)
      }
      event.preventDefault();
      event.stopPropagation();
      const href = `${url.pathname}${url.search}${url.hash}`;
      guardedNavigate(() => leavePage(router, href));
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router, guardedNavigate]);

  // Tab close / reload.
  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // Browser Back: once the form is dirty, add a copy of the current history
  // entry (keeping Next's state on it). Back then lands on the original entry
  // of the same page, where we ask before really going back.
  useEffect(() => {
    if (dirty && !useLeaveGuardStore.getState().armed) {
      window.history.pushState(window.history.state, "", window.location.href);
      setArmed(true);
    }
  }, [dirty]);

  useEffect(() => {
    function onPopState() {
      const { armed, dirty } = useLeaveGuardStore.getState();
      if (!armed) return;
      setArmed(false);
      if (!dirty) {
        // Nothing to lose any more: finish the Back the user asked for.
        window.history.back();
        return;
      }
      // Stay: put the guard entry back, then ask.
      window.history.pushState(window.history.state, "", window.location.href);
      setArmed(true);
      guardedNavigate(() => {
        useLeaveGuardStore.setState({ dirty: false, armed: false });
        window.history.go(-2);
      });
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [guardedNavigate]);

  return (
    <ConfirmationDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) cancelLeave();
      }}
      onConfirm={confirmLeave}
      lead="Leave"
      title="this page?"
      description="You have unsaved changes. Leaving now will discard them."
      confirmLabel="Leave"
    />
  );
}
