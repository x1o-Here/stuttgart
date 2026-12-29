"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import {
  computeChartTotals,
  tripDistance,
} from "@stuttgart/shared/running-charts/totals";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { isNotFound, LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { SectionLabel } from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useRunningChart } from "@/lib/data/running-charts";
import { formatDate } from "@/lib/helpers/format-date";
import { formatMoney, formatNumber, TD, TH } from "../components/chart-format";
import { DeleteRunningChartDialog } from "../components/running-chart-actions";
import { ChartStatusBadge, TripStatusBadge } from "../components/status-badge";

export default function RunningChartPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { activeCompany } = useAuth();
  const { data: chart, error } = useRunningChart(
    activeCompany ?? "",
    params.id,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!chart && error && !isNotFound(error)) {
    return (
      <LoadError
        variant="page"
        what="this running chart"
        back={{ href: "/finances/running-charts", label: "running charts" }}
      />
    );
  }

  if (!chart && !error) {
    return (
      <div className="p-4 md:p-8">
        <LoadingState message="Loading running chart..." variant="skeleton" />
      </div>
    );
  }

  if (!chart) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        <span className="eyebrow">Not found</span>
        <p className="heading text-2xl">
          <span className="text-muted-foreground">This running chart</span>{" "}
          could not be found.
        </p>
      </div>
    );
  }

  const totals = computeChartTotals(chart);
  const blank = (value: number | null, show: (v: number) => string) =>
    value === null ? "–" : show(value);
  const serial = formatSequence(chart.serialNo);

  return (
    <div className="page">
      <PageHeader
        back={{ href: `/fleet/${chart.vehicleId}`, label: chart.vehicleName }}
        eyebrow={`Journey record · ${chart.vehicleName}`}
        lead="Running chart"
        title={<span className="font-mono">{serial}</span>}
        description={
          <span className="flex flex-wrap items-center gap-2">
            Started {formatDate(chart.startDate)}
            <ChartStatusBadge status={chart.status} />
          </span>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/running-charts/${chart.id}/edit`}>
                <Pencil />
                Edit
              </Link>
            </Button>
            <Button
              variant="outline"
              disabled={chart.status !== "draft"}
              title={
                chart.status !== "draft"
                  ? "Some trips are on cash memos; remove them from the memos first"
                  : undefined
              }
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 />
              Delete
            </Button>
          </>
        }
      />
      <DeleteRunningChartDialog
        chart={chart}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        onDeleted={() => router.push(`/fleet/${chart.vehicleId}`)}
      />

      <dl className="cell-grid sm:grid-cols-2 lg:grid-cols-5">
        {(
          [
            ["Serial no", serial, true],
            ["Start date", formatDate(chart.startDate), false],
            ["Vehicle", chart.vehicleName, true],
            ["Driver", chart.driverName, false],
            ["Assistant", chart.assistantName ?? "–", false],
          ] as const
        ).map(([label, value, mono]) => (
          <div
            key={label}
            className="flex min-w-0 flex-col gap-2 bg-card px-5 py-4"
          >
            <dt className="eyebrow normal-case tracking-normal">{label}</dt>
            <dd className={`min-w-0 text-sm ${mono ? "font-mono" : ""}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <Section label="Trip details">
        <Table
          head={[
            "Trip",
            "Date",
            "Company",
            "Start",
            "End",
            "Weight (t)",
            "Bill no",
            "CRN no",
            "Status",
          ]}
          rows={chart.trips.map((t) => [
            t.tripNo,
            formatDate(t.date),
            t.company || "–",
            t.start,
            t.end,
            blank(t.weightTons, (w) => formatNumber(w, 3)),
            t.billNo || "–",
            t.crnNo || "–",
            t.cashMemoId && t.cashMemoBillNo !== null ? (
              <Link
                key="status"
                href={`/cash-memos/${t.cashMemoId}`}
                className="inline-flex items-center gap-2 underline-offset-4 hover:underline"
              >
                <TripStatusBadge status={t.status} />
                <span className="font-mono text-xs">
                  {formatSequence(t.cashMemoBillNo)}
                </span>
              </Link>
            ) : (
              <TripStatusBadge key="status" status={t.status} />
            ),
          ])}
        />
      </Section>

      <Section label="Meter readings">
        <Table
          head={["Trip", "Start meter", "End meter", "Km"]}
          rows={chart.trips.map((t) => [
            t.tripNo,
            t.startMeter,
            t.endMeter,
            tripDistance(t),
          ])}
          numeric={[1, 2, 3]}
        />
      </Section>

      <Section label="Fuel">
        <Table
          head={["Date", "Litres", "Rupees", "Meter reading", "From Account"]}
          rows={chart.fuel.map((f) => [
            formatDate(f.date),
            formatNumber(f.litres),
            blank(f.rupees, formatMoney),
            blank(f.meterReading, String),
            f.fromAccountName,
          ])}
          numeric={[1, 2, 3]}
          empty="No fuel recorded."
        />
        <dl className="cell-grid border-t sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["Total distance", `${formatNumber(totals.totalDistance, 0)} km`],
            ["Total fuel", `${formatNumber(totals.totalFuel)} L`],
            [
              "Litres / km",
              totals.litresPerKm === null
                ? "–"
                : formatNumber(totals.litresPerKm, 3),
            ],
            [
              "Fuel loss (litres)",
              chart.fuelLossLitres === null
                ? "–"
                : formatNumber(chart.fuelLossLitres),
            ],
            [
              "Fuel loss (amount)",
              chart.fuelLossAmount === null
                ? "–"
                : formatMoney(chart.fuelLossAmount),
            ],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col gap-1 bg-card px-5 py-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-mono tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section label="Given to driver">
        <Table
          head={["Date", "Voucher no", "Amount"]}
          rows={chart.advances.map((a) => [
            formatDate(a.date),
            a.voucherNo || "–",
            formatMoney(a.amount),
          ])}
          numeric={[2]}
          empty="Nothing given to the driver."
        />
      </Section>

      {chart.advances.length > 0 ? (
        <Section
          label="Advance accounts"
          aside={`→ ${chart.vehicleAccountName}`}
        >
          <Table
            head={["Voucher no", "Amount", "From Account"]}
            rows={chart.advances.map((a) => [
              a.voucherNo || "–",
              formatMoney(a.amount),
              a.fromAccountName,
            ])}
            numeric={[1]}
          />
        </Section>
      ) : null}

      <Section label="Spent by driver">
        <Table
          head={["Date", "Description", "Amount"]}
          rows={chart.expenses.map((e) => [
            formatDate(e.date),
            e.description,
            formatMoney(e.amount),
          ])}
          numeric={[2]}
          empty="No expenses."
        />
      </Section>

      {chart.expenses.length > 0 ? (
        <Section
          label="Expense accounts"
          aside={`${chart.vehicleAccountName} →`}
        >
          <Table
            head={["Description", "Amount", "To Account"]}
            rows={chart.expenses.map((e) => [
              e.description,
              formatMoney(e.amount),
              e.toAccountName,
            ])}
            numeric={[1]}
          />
        </Section>
      ) : null}

      <section className="flex px-4 py-5 md:px-6">
        <dl className="w-full max-w-md divide-y rounded-md border text-sm md:ml-auto">
          <div className="flex justify-between gap-4 px-4 py-2">
            <dt className="text-muted-foreground">Given to driver</dt>
            <dd className="font-mono tabular-nums">
              {formatMoney(totals.totalAdvances)}
            </dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-2">
            <dt className="text-muted-foreground">Total cost</dt>
            <dd className="font-mono tabular-nums">
              {formatMoney(totals.totalExpenses)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 bg-surface-muted px-4 py-3">
            <dt className="font-medium">
              {totals.balance > 0
                ? `Returned to ${chart.settlementAccountName ?? "—"}`
                : totals.balance < 0
                  ? `Paid from ${chart.settlementAccountName ?? "—"}`
                  : "Settled"}
            </dt>
            <dd className="flex items-baseline gap-2">
              <span className="font-mono text-xs text-muted-foreground">
                LKR
              </span>
              <span className="font-mono text-2xl font-light tabular-nums">
                {formatMoney(Math.abs(totals.balance))}
              </span>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function Section({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col">
      <div className="flex flex-wrap items-baseline justify-between gap-3 px-4 py-3 md:px-6">
        <SectionLabel>{label}</SectionLabel>
        {aside ? (
          <span className="font-mono text-xs text-muted-foreground">
            {aside}
          </span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Table({
  head,
  rows,
  numeric = [],
  empty = "Nothing here.",
}: {
  head: string[];
  rows: React.ReactNode[][];
  numeric?: number[];
  empty?: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="border-t px-4 py-4 text-sm text-muted-foreground md:px-6">
        {empty}
      </p>
    );
  }
  const align = (i: number) =>
    numeric.includes(i) ? "text-right font-mono tabular-nums" : "";
  return (
    <div className="overflow-auto border-t">
      <table className="w-full min-w-max text-sm">
        <thead className="bg-surface-muted">
          <tr>
            {head.map((h, i) => (
              <th
                key={h}
                className={`${TH} ${numeric.includes(i) ? "text-right" : ""} last:pr-4 md:last:pr-6`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, r) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: read-only rows in saved order
            <tr key={r} className="border-b last:border-b-0">
              {cells.map((cell, i) => (
                <td
                  key={head[i]}
                  className={`${TD} py-2.5 ${align(i)} last:pr-4 md:last:pr-6`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
