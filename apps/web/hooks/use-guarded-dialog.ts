"use client";

import { useState } from "react";

type Options = {
  /** True when closing now would lose what the user typed. */
  isDirty: boolean;
  /** Runs when the dialog closes without saving (reset the form here). */
  onDiscard?: () => void;
  /** While true (e.g. saving), closing is ignored. */
  busy?: boolean;
  /** Controlled mode. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/**
 * Open state for a dialog that holds a form:
 * - clicking outside never closes it (spread `contentProps` on DialogContent);
 * - Cancel, the X and Escape close it at once when nothing was entered, and
 *   ask "Discard your changes?" first when something was (render
 *   `<ConfirmationDialog {...confirm} />`).
 */
export function useGuardedDialog({
  isDirty,
  onDiscard,
  busy = false,
  open: controlledOpen,
  onOpenChange,
}: Options) {
  const [innerOpen, setInnerOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const open = controlledOpen ?? innerOpen;

  function setOpen(next: boolean) {
    if (controlledOpen === undefined) setInnerOpen(next);
    onOpenChange?.(next);
  }

  function close() {
    onDiscard?.();
    setOpen(false);
  }

  /** Close, asking first if the form has unsaved changes. */
  function requestClose() {
    if (busy) return;
    if (isDirty) setConfirming(true);
    else close();
  }

  return {
    open,
    /** Open or close directly (e.g. after a successful save). */
    setOpen,
    requestClose,
    /** Pass to `<Dialog onOpenChange>`. */
    onOpenChange: (next: boolean) => (next ? setOpen(true) : requestClose()),
    /** Spread on `<DialogContent>`. */
    contentProps: {
      onInteractOutside: (event: Event) => event.preventDefault(),
    },
    /** Spread on `<ConfirmationDialog>`. */
    confirm: {
      open: confirming,
      onOpenChange: setConfirming,
      onConfirm: () => {
        setConfirming(false);
        close();
      },
    },
  };
}

/** Spread on `<DialogContent>` of a form dialog: clicking outside doesn't close it. */
export const keepOpenOnOutsideClick = {
  onInteractOutside: (event: Event) => event.preventDefault(),
};
