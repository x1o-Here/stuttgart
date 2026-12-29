"use client";
// TanStack Table returns a stable table object, so the React Compiler would
// keep rendering stale rows when the data changes. Opt this file out.
"use no memo";

import {
  type ColumnDef,
  type ColumnFiltersState,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useState } from "react";
import {
  RuledTable,
  TableCaption,
  TablePager,
} from "@/components/shared/ruled-table";
import { TransactionsSortPopover } from "@/components/shared/transactions-sort-popover";
import { TruncatedText } from "@/components/shared/truncated-text";
import { Input } from "@/components/ui/input";
import { dateSearchText } from "@/lib/helpers/format-date";
import TransactionsDepartmentFilter from "./transactions-department-filter";
import { TransactionsTagFilter } from "./transactions-tag-filter";
import TransactionsVehicleFilter from "./transactions-vehicle-filter";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
}

const fuzzyFilter = (
  row: { original: unknown },
  _columnId: string,
  value: string,
) => {
  const searchValue = value.toLowerCase();

  return Object.values(row.original as Record<string, unknown>).some(
    (cellValue) => {
      if (cellValue === undefined || cellValue === null) return false;

      // Dates
      if (cellValue instanceof Date) {
        return dateSearchText(cellValue).includes(searchValue);
      }

      // Numbers
      if (typeof cellValue === "number") {
        return cellValue.toString().includes(searchValue);
      }

      // Strings
      if (typeof cellValue === "string") {
        return cellValue.toLowerCase().includes(searchValue);
      }

      return false;
    },
  );
};

export function DashboardTransactionsTable<TData, TValue>({
  columns,
  data,
}: DataTableProps<TData, TValue>) {
  const [search, setSearch] = useState("");
  const [sorting, setSorting] = useState([
    { id: "date", desc: true },
    { id: "createdAt", desc: true },
  ]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([
    { id: "tags", value: ["active"] },
  ]);
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  });

  const table = useReactTable({
    defaultColumn: {
      cell: ({ getValue }) => (
        <TruncatedText>{String(getValue() ?? "")}</TruncatedText>
      ),
    },
    data,
    columns,
    state: {
      globalFilter: search,
      sorting: sorting,
      columnFilters: columnFilters,
      pagination,
      columnVisibility: {
        createdAt: false,
        tags: false,
      },
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onGlobalFilterChange: setSearch,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onPaginationChange: setPagination,
    globalFilterFn: fuzzyFilter,
  });

  return (
    <div className="flex flex-col">
      <div className="flex shrink-0 flex-col gap-3 px-5 py-4">
        <TableCaption
          label="Transactions"
          count={table.getFilteredRowModel().rows.length}
        />
        <div className="flex w-full flex-wrap items-center gap-2">
          <TransactionsSortPopover
            onSortChange={(column, direction) => {
              setSorting([
                { id: column, desc: direction === "desc" },
                { id: "createdAt", desc: true },
              ]);
            }}
          />

          <Input
            placeholder="Search by description or amount"
            className="min-w-48 flex-1"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <TransactionsDepartmentFilter table={table} />
          <TransactionsVehicleFilter table={table} />

          <TransactionsTagFilter table={table} />
        </div>
      </div>

      <RuledTable
        table={table}
        emptyMessage="No transactions match these filters."
      />
      <TablePager table={table} />
    </div>
  );
}
