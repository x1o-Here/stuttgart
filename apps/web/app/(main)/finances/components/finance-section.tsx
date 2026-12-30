import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { TableCaption } from "@/components/shared/ruled-table";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
  /** A second dropdown, e.g. the type of trip record. */
  type?: {
    value: string;
    onChange: (value: string) => void;
    options: { value: string; label: string }[];
  };
  /** Records before filtering. */
  total: number;
};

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
        <div className="flex flex-col gap-2 px-4 pb-3 sm:flex-row">
          <Input
            aria-label={filter.placeholder}
            placeholder={filter.placeholder}
            className="flex-1"
            value={filter.search}
            onChange={(event) => filter.onSearch(event.target.value)}
          />
          {filter.type ? (
            <Select
              value={filter.type.value}
              onValueChange={filter.type.onChange}
            >
              <SelectTrigger
                aria-label="Type"
                className="w-full bg-card sm:w-44"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {filter.type.options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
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
          {filter.total > 0
            ? `No ${label.toLowerCase()} match this search or filter.`
            : empty}
        </p>
      ) : (
        <div className="overflow-x-auto border-t">{children}</div>
      )}
    </section>
  );
}
