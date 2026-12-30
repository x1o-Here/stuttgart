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
import { useLookupStore } from "@/stores/use-lookup-store";

interface TransactionsDepartmentFilterProps<TData> {
  table: Table<TData>;
}

export default function TransactionsDepartmentFilter<TData>({
  table,
}: TransactionsDepartmentFilterProps<TData>) {
  const departments = useLookupStore((s) => s.departments);
  const value =
    (table.getColumn("department")?.getFilterValue() as string | undefined) ??
    "all";

  return (
    <Select
      value={value}
      onValueChange={(value) => {
        table
          .getColumn("department")
          ?.setFilterValue(value === "all" ? undefined : value);
      }}
    >
      <SelectTrigger className="w-full bg-card sm:w-44" aria-label="Department">
        <SelectValue placeholder="Department" />
      </SelectTrigger>

      <SelectContent position="popper" side="bottom">
        <SelectItem value="all">All departments</SelectItem>
        {/* A remembered department that was renamed or deleted since. */}
        {value !== "all" && !departments.some((item) => item.name === value) ? (
          <SelectItem value={value}>{value}</SelectItem>
        ) : null}

        {departments.map((department) => (
          <SelectItem key={department.id} value={department.name}>
            {department.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
