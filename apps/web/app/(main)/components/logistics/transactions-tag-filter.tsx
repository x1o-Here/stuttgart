"use client";
// Receives a TanStack table object whose identity never changes, so the React
// Compiler would keep showing stale rows/filters. Opt this file out.
"use no memo";

import type { ColumnFiltersState, Table } from "@tanstack/react-table";
import { Checkbox } from "@/components/ui/checkbox";

/** Ledger lists start without corrected, deleted and reversal entries. */
export const HIDE_HISTORY_FILTER: ColumnFiltersState = [
  { id: "tags", value: ["active"] },
];

export function TransactionsHistoryToggle<TData>({
  table,
}: {
  table: Table<TData>;
}) {
  const column = table.getColumn("tags");

  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the Checkbox inside is the control
    <label className="flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md border bg-card px-3 text-sm">
      <Checkbox
        checked={column?.getFilterValue() !== undefined}
        onCheckedChange={(checked) =>
          column?.setFilterValue(checked ? ["active"] : undefined)
        }
      />
      Hide corrected and deleted entries
    </label>
  );
}
