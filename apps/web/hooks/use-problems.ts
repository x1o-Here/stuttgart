"use client";

import { useState } from "react";

/** Field key → what's wrong with it. */
export type Problems = Record<string, string>;

/** Scrolls to the first field marked by `CheckedField` and focuses it. */
function goToFirstProblem() {
  const field = document.querySelector<HTMLElement>("[data-problem]");
  if (!field) return;
  field.scrollIntoView({ block: "center", inline: "center" });
  field
    .querySelector<HTMLElement>("input, textarea, button")
    ?.focus({ preventScroll: true });
}

/**
 * Checks for the full-page forms. `found` is everything wrong right now, worked
 * out on each render. Nothing is marked until `check()` runs on save; after that
 * each mark goes away as soon as its field is right. Rows added later aren't
 * marked until the next save.
 *
 * A form in steps passes the current step's keys to `check`, so moving on only
 * needs that step to be right; marks on other steps stay.
 */
export function useProblems(found: Problems) {
  const [flagged, setFlagged] = useState<string[]>([]);
  const shown = flagged.filter((key) => found[key]);

  return {
    /** Keys of the fields marked now. */
    shown,
    count: shown.length,
    /** Message for a field, once a save attempt has found it wrong. */
    problem: (key: string) => (shown.includes(key) ? found[key] : undefined),
    /** Call on save: true when all is well, else marks and goes to the first. */
    check: (only?: string[]) => {
      const keys = Object.keys(found).filter(
        (key) => !only || only.includes(key),
      );
      setFlagged(only ? [...new Set([...shown, ...keys])] : keys);
      if (keys.length === 0) return true;
      // After the marks are on screen.
      requestAnimationFrame(goToFirstProblem);
      return false;
    },
  };
}
