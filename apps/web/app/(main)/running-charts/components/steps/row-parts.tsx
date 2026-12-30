"use client";

import { Plus } from "lucide-react";
import CalendarPopover from "@/components/shared/calendar-popover";
import { Button } from "@/components/ui/button";
import type { Dated } from "../../../trip-records/components/trip-rows";
import { parseDateInput, toDateInput } from "../chart-format";

export function AddRowButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick}>
      <Plus />
      {label}
    </Button>
  );
}

/** A row's date; picking one stops it following the record's date. */
export function RowDate({
  value,
  onChange,
}: {
  value: string;
  onChange: (patch: Dated) => void;
}) {
  return (
    <div className="min-w-40">
      <CalendarPopover
        value={parseDateInput(value)}
        onChange={(date) => {
          if (date) onChange({ date: toDateInput(date), dateTouched: true });
        }}
      />
    </div>
  );
}

/** Says a table has no rows. */
export function EmptyRow({
  columns,
  children,
}: {
  columns: number;
  children: React.ReactNode;
}) {
  return (
    <tr>
      <td
        colSpan={columns}
        className="border-b px-4 py-4 text-muted-foreground md:px-6"
      >
        {children}
      </td>
    </tr>
  );
}
