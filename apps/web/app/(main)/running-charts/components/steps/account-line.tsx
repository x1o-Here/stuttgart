"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Rows normally all use the default account, so it's named once above the
 * table. The account column opens on "Change", or when a row already uses
 * another account.
 */
export function useAccountColumn(picked: string[], defaultId: string) {
  const [changing, setChanging] = useState(false);
  const differs = picked.some((id) => id && defaultId && id !== defaultId);
  return { open: changing || differs, setChanging };
}

export function AccountLine({
  from,
  to,
  side,
  rows,
  column,
  onReset,
}: {
  from: string;
  to: string;
  /** Which of the two can be changed. */
  side: "from" | "to";
  /** What the rows are, as in "fuel rows". */
  rows: string;
  column: ReturnType<typeof useAccountColumn>;
  /** Puts every row back on the default. */
  onReset: () => void;
}) {
  const label = side === "from" ? "From Account" : "To Account";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-3 text-sm text-muted-foreground md:px-6">
      {column.open ? (
        <span>{label} is set on each row.</span>
      ) : (
        <span>
          From Account <span className="text-foreground">{from}</span> → To
          Account <span className="text-foreground">{to}</span>
        </span>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={column.open ? undefined : `Change ${label} of the ${rows}`}
        onClick={() => {
          if (column.open) onReset();
          column.setChanging(!column.open);
        }}
      >
        {column.open ? `Use ${side === "from" ? from : to} for all` : "Change"}
      </Button>
    </div>
  );
}
