"use client";

import { useMemo } from "react";
import { DotMeter } from "@/components/shared/dots";
import { isActiveTransaction } from "@/lib/helpers/transaction-tags";
import type { Transaction } from "./logistics/columns";

const TOP_DEPARTMENTS = 4;

function money(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

function summarise(transactions: Transaction[], now: Date) {
  const thisMonth = now.getFullYear() * 12 + now.getMonth();
  const totals = { value: 0, count: 0, lastValue: 0, lastCount: 0 };
  const departments = new Map<string, number>();

  for (const tx of transactions) {
    if (!isActiveTransaction(tx.tags)) continue;
    const month = tx.date.getFullYear() * 12 + tx.date.getMonth();
    const amount = Number(tx.amount) || 0;
    if (month === thisMonth) {
      totals.value += amount;
      totals.count += 1;
      const name = tx.department?.trim() || "No department";
      departments.set(name, (departments.get(name) ?? 0) + amount);
    } else if (month === thisMonth - 1) {
      totals.lastValue += amount;
      totals.lastCount += 1;
    }
  }

  const ranked = [...departments].sort((a, b) => b[1] - a[1]);
  return { ...totals, departments: ranked.slice(0, TOP_DEPARTMENTS) };
}

/** This month at a glance: value and entries against last month, and where. */
export function MonthOverview({
  transactions,
}: {
  transactions: Transaction[];
}) {
  const stats = useMemo(
    () => summarise(transactions, new Date()),
    [transactions],
  );

  return (
    <div data-plain className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <Comparison
        title="Value recorded this month"
        unit="LKR"
        current={stats.value}
        previous={stats.lastValue}
        tone="brand"
      />
      <Comparison
        title="Entries this month"
        current={stats.count}
        previous={stats.lastCount}
      />
      <section className="flex flex-col gap-4 rounded-lg border bg-card p-5 md:col-span-2 xl:col-span-1">
        <h2 className="text-sm font-medium">By department this month</h2>
        {stats.departments.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing recorded yet this month.
          </p>
        ) : (
          <ul className="grid gap-x-6 gap-y-2.5 md:grid-cols-2 xl:grid-cols-1">
            {stats.departments.map(([name, value]) => (
              <li
                key={name}
                className="grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem] items-center gap-3 text-sm"
              >
                <span className="truncate" title={name}>
                  {name}
                </span>
                <DotMeter
                  value={value}
                  max={stats.value}
                  label={`${name}, share of this month’s value`}
                  rows={1}
                />
                <span className="text-right font-mono text-xs tabular-nums text-muted-foreground">
                  {money(value)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Comparison({
  title,
  unit,
  current,
  previous,
  tone,
}: {
  title: string;
  unit?: string;
  current: number;
  previous: number;
  tone?: "brand";
}) {
  const share = previous > 0 ? Math.round((current / previous) * 100) : null;
  return (
    <section className="flex flex-col justify-between gap-6 rounded-lg border bg-card p-5">
      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-medium">{title}</h2>
        <p className="flex items-baseline gap-2 font-mono tabular-nums">
          {unit && (
            <span className="text-xs text-muted-foreground">{unit}</span>
          )}
          <span className="truncate text-3xl font-light">{money(current)}</span>
        </p>
      </div>
      <div className="flex flex-col gap-2.5">
        <DotMeter
          value={current}
          max={previous}
          tone={tone}
          label={`${title}, compared with all of last month`}
        />
        <p className="flex justify-between gap-3 font-mono text-xs tabular-nums text-muted-foreground">
          <span>{share === null ? "No entries last month" : `${share}%`}</span>
          <span>Last month {money(previous)}</span>
        </p>
      </div>
    </section>
  );
}
