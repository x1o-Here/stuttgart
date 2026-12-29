import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { TableCaption } from "@/components/shared/ruled-table";

export const FIN_TH =
  "font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-muted-foreground first:pl-4 last:pr-4";
export const FIN_TD = "py-2.5 first:pl-4 last:pr-4";

/** Caption + action, then loading / error / empty states or the table. */
export function FinanceSection({
  label,
  count,
  loading,
  error,
  empty,
  action,
  children,
}: {
  label: string;
  count: number;
  loading: boolean;
  error: unknown;
  empty: string;
  action?: React.ReactNode;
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
          {empty}
        </p>
      ) : (
        <div className="overflow-x-auto border-t">{children}</div>
      )}
    </section>
  );
}
