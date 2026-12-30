import type { RunningChartTotals } from "@stuttgart/shared/running-charts/totals";
import { formatMoney } from "../chart-format";

/** What the driver was given and spent, and what's left; `children` is a note under it. */
export function DriverBalance({
  totals,
  children,
}: {
  totals: RunningChartTotals;
  children: React.ReactNode;
}) {
  return (
    <div className="w-full max-w-md divide-y rounded-md border text-sm md:ml-auto">
      <dl className="divide-y">
        <Row label="Given to driver" value={totals.totalAdvances} />
        <Row label="Total cost" value={totals.totalExpenses} />
        <div className="flex items-baseline justify-between gap-4 bg-surface-muted px-4 py-3">
          <dt className="font-medium">
            {totals.balance >= 0 ? "Left with driver" : "Driver is short"}
          </dt>
          <dd className="flex items-baseline gap-2">
            <span className="font-mono text-xs text-muted-foreground">LKR</span>
            <span className="font-mono text-2xl font-light tabular-nums">
              {formatMoney(Math.abs(totals.balance))}
            </span>
          </dd>
        </div>
      </dl>
      <p className="px-4 py-2 text-xs text-muted-foreground">{children}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono tabular-nums">{formatMoney(value)}</dd>
    </div>
  );
}
