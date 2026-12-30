"use client";

import {
  type SortOption,
  SortPopover,
} from "@/components/shared/transactions-sort-popover";

interface InvoicesSortPopoverProps {
  sorting: { id: string; desc: boolean }[];
  onSortChange: (column: string, direction: "asc" | "desc") => void;
}

const INVOICE_SORT_OPTIONS: readonly SortOption[] = [
  { label: "Open invoices first", column: "isActive", direction: "desc" },
  { label: "Newest first", column: "date", direction: "desc" },
  { label: "Oldest first", column: "date", direction: "asc" },
  { label: "Total, high to low", column: "totalAmount", direction: "desc" },
  { label: "Total, low to high", column: "totalAmount", direction: "asc" },
  {
    label: "Outstanding, high to low",
    column: "outstandingAmount",
    direction: "desc",
  },
  {
    label: "Outstanding, low to high",
    column: "outstandingAmount",
    direction: "asc",
  },
];

export function InvoicesSortPopover(props: InvoicesSortPopoverProps) {
  return <SortPopover {...props} options={INVOICE_SORT_OPTIONS} />;
}
