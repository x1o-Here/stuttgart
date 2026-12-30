import type { SortingState } from "@tanstack/react-table";
import { CircleX } from "lucide-react";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { TableCaption } from "@/components/shared/ruled-table";
import {
  type SortOption,
  SortPopover,
} from "@/components/shared/transactions-sort-popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSavedState } from "@/hooks/use-saved-state";
import { cn } from "@/lib/utils";

export const FIN_TH =
  "font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-muted-foreground first:pl-4 last:pr-4";
export const FIN_TD = "py-2.5 first:pl-4 last:pr-4";

export type FinanceFilter = {
  search: string;
  onSearch: (value: string) => void;
  /** What the search looks in, e.g. "Search by invoice no, client or date". */
  placeholder: string;
  status: string;
  onStatus: (value: string) => void;
  statuses: { value: string; label: string }[];
  /** Tabs above the filters, e.g. the kind of trip record. */
  tabs?: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    options: { value: string; label: string; count: number }[];
  };
  sort: React.ComponentProps<typeof SortPopover>;
  /** Records before filtering. */
  total: number;
};

/** A sort choice; `compare` puts the lowest first and `direction` applies it. */
export type FinanceSort<T> = SortOption & { compare: (a: T, b: T) => number };

/** A list's sort order, remembered in this browser. The first option is the default. */
export function useFinanceSort<T>(
  name: string,
  options: readonly FinanceSort<T>[],
) {
  const [sorting, setSorting] = useSavedState<SortingState>(name, NO_SORT);
  const chosen =
    options.find(
      (option) =>
        option.column === sorting[0]?.id &&
        (option.direction === "desc") === sorting[0].desc,
    ) ?? options[0];
  return {
    sortRows: (rows: T[]) =>
      [...rows].sort((a, b) =>
        chosen.direction === "desc"
          ? chosen.compare(b, a)
          : chosen.compare(a, b),
      ),
    sort: {
      sorting,
      options,
      onSortChange: (column: string, direction: "asc" | "desc") =>
        setSorting(
          column === options[0].column && direction === options[0].direction
            ? NO_SORT
            : [{ id: column, desc: direction === "desc" }],
        ),
    },
  };
}

const NO_SORT: SortingState = [];

/** True when every word typed is somewhere in the record's text. */
export function matchesSearch(search: string, fields: string[]) {
  const text = fields.join(" | ").toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** Caption + action and filters, then loading / error / empty states or the table. */
export function FinanceSection({
  label,
  count,
  loading,
  error,
  empty,
  action,
  filter,
  children,
}: {
  label: string;
  count: number;
  loading: boolean;
  error: unknown;
  empty: string;
  action?: React.ReactNode;
  filter: FinanceFilter;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <TableCaption
          label={label}
          count={loading || error ? undefined : count}
        />
        {action}
      </div>
      {!loading && !error && filter.total > 0 ? (
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
          {filter.tabs ? (
            <fieldset
              aria-label={filter.tabs.label}
              className="flex h-10 w-fit max-w-full shrink-0 items-center overflow-x-auto rounded-lg border bg-muted p-[3px] dark:bg-canvas"
            >
              {filter.tabs.options.map((tab) => {
                const active = tab.value === filter.tabs?.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => filter.tabs?.onChange(tab.value)}
                    className={cn(
                      "flex h-full shrink-0 items-center gap-1.5 rounded-md border px-2 text-sm sm:px-3 font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      active
                        ? "border-border bg-card text-foreground dark:bg-accent"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab.label}
                    <span className="font-mono text-xs font-normal tabular-nums text-muted-foreground">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </fieldset>
          ) : null}
          <SortPopover {...filter.sort} />
          <Input
            aria-label={filter.placeholder}
            placeholder={filter.placeholder}
            className="min-w-full flex-1 sm:min-w-80"
            value={filter.search}
            onChange={(event) => filter.onSearch(event.target.value)}
          />
          <Select value={filter.status} onValueChange={filter.onStatus}>
            <SelectTrigger
              aria-label="Status"
              className="w-full bg-card sm:w-44"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {filter.statuses.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {filter.search.trim() || filter.status !== "all" ? (
            <Button
              variant="ghost"
              onClick={() => {
                filter.onSearch("");
                filter.onStatus("all");
              }}
            >
              <CircleX />
              Clear
            </Button>
          ) : null}
        </div>
      ) : null}
      {loading ? (
        <div className="px-4 pb-4">
          <LoadingState
            message={`Loading ${label.toLowerCase()}...`}
            variant="compact"
          />
        </div>
      ) : error ? (
        <LoadError what={label.toLowerCase()} className="border-t" />
      ) : count === 0 ? (
        <p className="border-t px-4 py-6 text-sm text-muted-foreground">
          {filter.search.trim() || filter.status !== "all"
            ? `No ${label.toLowerCase()} match this search or filter.`
            : empty}
        </p>
      ) : (
        <div className="overflow-x-auto border-t">{children}</div>
      )}
    </section>
  );
}
