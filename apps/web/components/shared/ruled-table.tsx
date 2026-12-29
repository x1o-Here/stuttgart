"use client";
// Receives a TanStack table object whose identity never changes, so the React
// Compiler would keep showing stale rows/filters. Opt this file out.
"use no memo";

import type {
  ColumnDefTemplate,
  Row,
  Table as TanstackTable,
} from "@tanstack/react-table";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

/**
 * Column functions are called, not mounted as components. As components they
 * would be thrown away whenever the columns are rebuilt, closing any dialog
 * opened from a row and losing what was typed. So they can't use hooks
 * themselves; put those in a component the function returns.
 */
function renderColumn<TContext extends object>(
  template: ColumnDefTemplate<TContext> | undefined,
  context: TContext,
) {
  return typeof template === "function" ? template(context) : template;
}

/** Follow the record, not its position, so an open dialog never changes record. */
function rowKey<TData>(row: Row<TData>) {
  const id = (row.original as { id?: unknown } | null)?.id;
  return typeof id === "string" && id ? id : row.id;
}

type RuledTableProps<TData> = {
  table: TanstackTable<TData>;
  emptyMessage?: React.ReactNode;
  /** Makes rows clickable (e.g. open a record). */
  onRowClick?: (row: TData) => void;
  className?: string;
};

/**
 * Table body for a panel: sticky mono header on
 * surface-muted, hairline rows, no vertical rules.
 */
export function RuledTable<TData>({
  table,
  emptyMessage = "No results.",
  onRowClick,
  className,
}: RuledTableProps<TData>) {
  const rows = table.getRowModel().rows;
  const columnCount = table.getVisibleLeafColumns().length;

  return (
    <div
      className={cn(
        "relative min-h-0 flex-1 overflow-auto border-t",
        className,
      )}
    >
      <Table
        className="w-full table-fixed border-separate border-spacing-0"
        // The outer element scrolls, so the header can stick to it.
        containerClassName="overflow-visible"
        style={{ minWidth: Math.min(table.getTotalSize(), 880) }}
      >
        <TableHeader className="sticky top-0 z-10 bg-surface-muted">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow
              key={headerGroup.id}
              className="bg-surface-muted hover:bg-surface-muted"
            >
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  className="overflow-hidden border-b font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-muted-foreground first:pl-5 last:pr-5"
                  style={{ width: `${header.getSize()}px` }}
                >
                  {header.isPlaceholder
                    ? null
                    : renderColumn(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.length ? (
            rows.map((row) => (
              <TableRow
                key={rowKey(row)}
                data-state={row.getIsSelected() && "selected"}
                className={cn(
                  "text-foreground/80 hover:bg-surface-muted",
                  onRowClick && "cursor-pointer",
                )}
                onClick={
                  onRowClick ? () => onRowClick(row.original) : undefined
                }
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell
                    key={cell.column.id}
                    className="overflow-hidden border-b py-3.5 first:pl-5 last:pr-5"
                    style={{ width: `${cell.column.getSize()}px` }}
                  >
                    {renderColumn(
                      cell.column.columnDef.cell,
                      cell.getContext(),
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={columnCount}
                className="h-24 text-center text-muted-foreground"
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/** Small caption row above a ruled table: label + live count. */
export function TableCaption({
  label,
  count,
}: {
  label: React.ReactNode;
  count?: number;
}) {
  return (
    <div className="flex items-baseline gap-3">
      <span className="text-sm font-medium">{label}</span>
      {count !== undefined && (
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {count}
        </span>
      )}
    </div>
  );
}

/** Footer row for paginated ruled tables: count + previous / next. */
export function TablePager<TData>({ table }: { table: TanstackTable<TData> }) {
  const pageCount = Math.max(table.getPageCount(), 1);
  const page = table.getState().pagination.pageIndex + 1;
  const total = table.getFilteredRowModel().rows.length;

  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-t px-5 py-3">
      <p className="font-mono text-xs tabular-nums text-muted-foreground">
        Page {page} of {pageCount} · {total} {total === 1 ? "row" : "rows"}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
        >
          <ChevronLeft />
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
        >
          Next
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
