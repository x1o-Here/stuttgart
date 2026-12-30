"use client";
// TanStack Table returns a stable table object, so the React Compiler would
// keep rendering stale rows when the data changes. Opt this file out.
"use no memo";

import {
  type ColumnFiltersState,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { TruncatedText } from "@/components/shared/truncated-text";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAccountsContext } from "@/contexts/useAccountsContext";
import { useSavedState } from "@/hooks/use-saved-state";
import { isHiddenByDefaultAccountType } from "@/lib/constants/client-account";
import { cn } from "@/lib/utils";
import { useLookupStore } from "@/stores/use-lookup-store";
import {
  accountsColumns,
  DEFAULT_ACCOUNT_TYPE_FILTER,
} from "./components/accounts-columns";
import AddAccountDialog from "./components/add-account-dialog";

const ACCOUNTS_PAGE_SIZE = 12;

const MAIN_ACCOUNTS: ColumnFiltersState = [
  { id: "accountType", value: DEFAULT_ACCOUNT_TYPE_FILTER },
];

export default function AccountsPage() {
  const { accounts, loading, error } = useAccountsContext();
  const accountTypes = useLookupStore((s) => s.accountTypes);
  const accountTypesLoading = useLookupStore((s) => s.loading["account-types"]);

  const columns = useMemo(() => accountsColumns, []);
  const [globalFilter, setGlobalFilter] = useState("");
  const [columnFilters, setColumnFilters] = useSavedState<ColumnFiltersState>(
    "accounts.filters",
    MAIN_ACCOUNTS,
  );
  const [visibleCount, setVisibleCount] = useState(ACCOUNTS_PAGE_SIZE);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const table = useReactTable({
    data: accounts,
    columns,

    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),

    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,

    state: {
      globalFilter,
      columnFilters,
    },
  });

  const filteredRows = table.getRowModel().rows;
  const visibleRows = filteredRows.slice(0, visibleCount);
  const hasMoreRows = visibleCount < filteredRows.length;

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset paging whenever the search, filters or list size change
  useEffect(() => {
    setVisibleCount(ACCOUNTS_PAGE_SIZE);
    scrollAreaRef.current?.scrollTo({ top: 0 });
  }, [globalFilter, columnFilters, accounts.length]);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    const scrollRoot = scrollAreaRef.current;
    if (!sentinel || !scrollRoot || !hasMoreRows) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((current) =>
            Math.min(current + ACCOUNTS_PAGE_SIZE, filteredRows.length),
          );
        }
      },
      { root: scrollRoot, rootMargin: "200px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filteredRows.length, hasMoreRows]);

  // Accounts the "Main accounts" view leaves out, among those searched for.
  const typeFilter = table.getColumn("accountType")?.getFilterValue();
  const query = globalFilter.trim().toLowerCase();
  const hiddenAccounts =
    typeFilter === DEFAULT_ACCOUNT_TYPE_FILTER
      ? accounts.filter(
          (account) =>
            isHiddenByDefaultAccountType(account.accountType) &&
            `${account.name}\n${account.accountType}`
              .toLowerCase()
              .includes(query),
        )
      : [];
  const hiddenKinds = new Intl.ListFormat("en-GB").format(
    [...new Set(hiddenAccounts.map((a) => a.accountType?.trim().toLowerCase()))]
      .filter((kind) => kind !== undefined)
      .sort(),
  );

  const balanceFormat = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <div className="page page-fill">
      <PageHeader
        eyebrow="Finance"
        title="Accounts"
        description={
          loading
            ? "Loading accounts…"
            : error
              ? "Not loaded"
              : `${filteredRows.length} shown · ${accounts.length} in total`
        }
        actions={<AddAccountDialog />}
      />

      <div data-plain className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Search by account or type"
          value={(table.getState().globalFilter as string) ?? ""}
          onChange={(e) => table.setGlobalFilter(e.target.value)}
          className="min-w-48 flex-1"
        />
        <Select
          value={
            (table.getColumn("accountType")?.getFilterValue() as
              | string
              | undefined) ?? "all"
          }
          onValueChange={(value) => {
            table
              .getColumn("accountType")
              ?.setFilterValue(value === "all" ? undefined : value);
          }}
        >
          <SelectTrigger
            className="w-full bg-card sm:w-64"
            aria-label="Account type"
          >
            <SelectValue placeholder="Filter by account type" />
          </SelectTrigger>

          <SelectContent position="popper" side="bottom">
            <SelectItem value={DEFAULT_ACCOUNT_TYPE_FILTER}>
              Main accounts
            </SelectItem>
            <SelectItem value="all">All account types</SelectItem>
            {/* A remembered type that was renamed or deleted since. */}
            {typeof typeFilter === "string" &&
            typeFilter !== DEFAULT_ACCOUNT_TYPE_FILTER &&
            !accountTypes.some((type) => type.name === typeFilter) ? (
              <SelectItem value={typeFilter}>{typeFilter}</SelectItem>
            ) : null}

            {accountTypesLoading ? (
              <SelectItem value="__loading" disabled>
                Loading types...
              </SelectItem>
            ) : (
              accountTypes.map((accountType) => (
                <SelectItem key={accountType.id} value={accountType.name}>
                  {accountType.name}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
      </div>

      {!loading && !error && hiddenAccounts.length > 0 ? (
        <p data-plain className="text-sm text-muted-foreground">
          {hiddenAccounts.length} {query ? "matching " : ""}
          {hiddenKinds} account{hiddenAccounts.length === 1 ? "" : "s"} hidden
          {" · "}
          <button
            type="button"
            className="rounded-sm font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            onClick={() =>
              table.getColumn("accountType")?.setFilterValue(undefined)
            }
          >
            Show
          </button>
        </p>
      ) : null}

      <div
        ref={scrollAreaRef}
        data-plain
        className="-m-1 min-h-0 flex-1 overflow-y-auto p-1"
      >
        {loading ? (
          <div>
            <LoadingState
              message="Loading accounts..."
              variant="skeleton"
              rows={6}
            />
          </div>
        ) : error ? (
          <LoadError what="accounts" />
        ) : filteredRows.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            No accounts match this search or type.
          </p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visibleRows.map((row) => {
                const account = row.original;
                const negative = account.balance < 0;

                return (
                  <Link
                    key={account.id}
                    href={`/accounts/${account.id}`}
                    className="group flex min-w-0 flex-col gap-8 rounded-lg border bg-card p-5 transition-colors outline-none hover:border-input hover:bg-surface-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="eyebrow min-w-0 truncate normal-case tracking-normal">
                        {account.accountType || "Unassigned"}
                      </span>
                      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                    </div>
                    <div className="flex min-w-0 flex-col gap-1">
                      <TruncatedText className="font-medium text-foreground">
                        {account.name}
                      </TruncatedText>
                      <p className="flex min-w-0 items-baseline gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          LKR
                        </span>
                        <TruncatedText
                          className={cn(
                            "font-mono text-2xl font-light tabular-nums",
                            negative ? "text-destructive" : "text-foreground",
                          )}
                        >
                          {balanceFormat.format(account.balance)}
                        </TruncatedText>
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>

            {hasMoreRows && (
              <div ref={loadMoreRef} className="h-8" aria-hidden />
            )}
          </>
        )}
      </div>
    </div>
  );
}
