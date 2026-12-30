"use client";

import { Slot } from "radix-ui";
import { useId } from "react";

/**
 * Marks its one control (input, picker or select trigger) as wrong and says why
 * underneath. The message comes from `useProblems`.
 */
export function CheckedField({
  message,
  children,
}: {
  message?: string;
  children: React.ReactElement;
}) {
  const id = useId();
  return (
    <div
      data-problem={message ? "" : undefined}
      className="flex flex-col gap-1.5"
    >
      <Slot.Root
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? id : undefined}
      >
        {children}
      </Slot.Root>
      {message ? (
        // Wraps to the control's width, so it never widens a table column.
        <p id={id} className="w-0 min-w-full text-xs text-destructive">
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** Footer line on a form: how many marked fields are left to fix. */
export function ProblemCount({ count }: { count: number }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {count === 1
        ? "1 field needs fixing. It’s marked in red."
        : `${count} fields need fixing. They’re marked in red.`}
    </p>
  );
}
