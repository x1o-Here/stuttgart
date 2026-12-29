"use client";
// Receives a TanStack table object whose identity never changes, so the React
// Compiler would keep showing stale rows/filters. Opt this file out.
"use no memo";

import type { Table } from "@tanstack/react-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type ClientInvoice,
  INVOICE_STATUS_LABEL,
  type InvoiceStatus,
} from "./invoices-columns";

const STATUS_OPTIONS: { value: InvoiceStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "issued", label: INVOICE_STATUS_LABEL.issued },
  { value: "paid", label: INVOICE_STATUS_LABEL.paid },
  { value: "partial", label: INVOICE_STATUS_LABEL.partial },
  { value: "overdue", label: "Overdue" },
  { value: "cancelled", label: "Cancelled" },
];

type InvoicesStatusFilterProps = {
  table: Table<ClientInvoice>;
};

export default function InvoicesStatusFilter({
  table,
}: InvoicesStatusFilterProps) {
  const column = table.getColumn("status");
  const value = (column?.getFilterValue() as string | undefined) ?? "all";

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next === "all") {
          column?.setFilterValue(undefined);
        } else {
          column?.setFilterValue(next);
        }
      }}
    >
      <SelectTrigger className="w-full shrink-0 bg-card sm:w-40">
        <SelectValue placeholder="Status" />
      </SelectTrigger>
      <SelectContent>
        {STATUS_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
