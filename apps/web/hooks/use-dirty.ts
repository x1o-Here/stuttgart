"use client";

import { useState } from "react";

/**
 * Whether a `useState` form differs from where it started.
 *
 * With `baseline`, the form is compared to it (for dialogs, pass what the
 * fields hold when the dialog opens). Without it, the value on first render
 * is the baseline. Leave auto-filled values the user hasn't touched out of
 * `value`, so they don't count as changes.
 */
export function useDirty(value: unknown, baseline?: unknown): boolean {
  const current = JSON.stringify(value);
  const [initial] = useState(current);
  return (
    current !== (baseline === undefined ? initial : JSON.stringify(baseline))
  );
}
