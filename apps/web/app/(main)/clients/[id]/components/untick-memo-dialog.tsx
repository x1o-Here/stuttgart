"use client";

import ConfirmationDialog from "@/components/custom/confirmation-dialog";

/** A memo being unticked on an invoice, and the rows that came from it. */
export type UntickedMemo = {
  id: string;
  billNo: string;
  rows: { id: string; number: number; text: string }[];
  /** Trips whose row wasn't found: it was changed or removed since. */
  missing: number;
};

type Props = {
  memo: UntickedMemo | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Unticks the memo, and removes its rows or leaves them. */
  onUntick: (removeRows: boolean) => void;
};

/** Asked on every untick; closing it leaves the memo ticked. */
export function UntickMemoDialog({
  memo,
  open,
  onOpenChange,
  onUntick,
}: Props) {
  const rows = memo?.rows ?? [];
  const missing = memo?.missing ?? 0;
  const one = rows.length === 1;
  return (
    <ConfirmationDialog
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={() => onUntick(rows.length > 0)}
      eyebrow={`Invoice · Cash memo ${memo?.billNo ?? ""}`}
      lead="Untick"
      title={`memo ${memo?.billNo ?? ""}?`}
      description={
        rows.length > 0
          ? `Remove its ${one ? "row" : "rows"} from this invoice too? If you keep ${one ? "it" : "them"}, the same trips can be billed again on another invoice.`
          : "None of the rows match its trips, so nothing will be removed."
      }
      destructive={rows.length > 0}
      confirmLabel={
        rows.length > 0 ? `Remove ${one ? "row" : "rows"}` : "Untick memo"
      }
      alternative={
        rows.length > 0
          ? {
              label: `Keep ${one ? "row" : "rows"}`,
              onSelect: () => onUntick(false),
            }
          : undefined
      }
      cancelLabel="Cancel"
    >
      {rows.length > 0 || missing > 0 ? (
        <div className="flex flex-col gap-3 text-sm">
          {rows.length > 0 ? (
            <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto">
              {rows.map((row) => (
                <li key={row.id} className="flex gap-3">
                  <span className="shrink-0 font-mono text-xs leading-5 tabular-nums text-muted-foreground">
                    Row {row.number}
                  </span>
                  <span className="min-w-0">{row.text}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {missing > 0 ? (
            <p className="text-muted-foreground">
              {missing === 1
                ? "1 of its trips has no matching row, because the row was changed or removed. Check the rows yourself."
                : `${missing} of its trips have no matching row, because the rows were changed or removed. Check the rows yourself.`}
            </p>
          ) : null}
        </div>
      ) : null}
    </ConfirmationDialog>
  );
}
