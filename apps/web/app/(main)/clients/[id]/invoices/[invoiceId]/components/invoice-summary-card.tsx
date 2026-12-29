"use client";

import type * as React from "react";
import { DotMeter } from "@/components/shared/dots";
import type { ClientInvoiceDocument } from "../../../invoice-model";
import {
  invoiceHasVat,
  outstandingFromPayments,
  roundMoney,
} from "../../../invoice-model";

function formatMoney(value: number) {
  return roundMoney(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

type InvoiceSummaryCardProps = {
  invoice: ClientInvoiceDocument;
  /** Sum of active payments for this invoice. */
  paidAmount?: number;
};

function Money({ value, strong }: { value: number; strong?: boolean }) {
  return (
    <span className="flex items-baseline gap-2">
      <span className="font-mono text-xs text-muted-foreground">LKR</span>
      <span
        className={`font-mono tabular-nums ${
          strong ? "text-2xl font-light text-foreground" : "text-base"
        }`}
      >
        {formatMoney(value)}
      </span>
    </span>
  );
}

/** Ruled facts grid summarising an invoice's figures. */
export default function InvoiceSummaryCard({
  invoice,
  paidAmount = 0,
}: InvoiceSummaryCardProps) {
  const outstanding =
    invoice.status === "paid"
      ? 0
      : outstandingFromPayments(invoice.totalIncludingVat, paidAmount);

  const hasVat = invoiceHasVat(invoice);
  const facts: { label: string; value: React.ReactNode }[] = [
    {
      label: "Purchaser",
      value: <span>{invoice.client.name || "–"}</span>,
    },
    {
      label: "Value of supply",
      value: <Money value={invoice.totalAmount} />,
    },
    ...(hasVat
      ? [
          { label: "VAT", value: <Money value={invoice.vatAmount} /> },
          {
            label: "Total incl. VAT",
            value: <Money value={invoice.totalIncludingVat} />,
          },
        ]
      : []),
    {
      label: "Paid",
      value: (
        <span className="flex flex-col gap-2">
          <Money value={paidAmount} />
          <DotMeter
            value={paidAmount}
            max={invoice.totalIncludingVat}
            label="Share of the invoice paid"
            rows={2}
          />
        </span>
      ),
    },
    {
      label: "Outstanding",
      value: <Money value={outstanding} strong />,
    },
  ];
  // Numbered after filtering so the labels stay 01, 02, … without gaps.

  return (
    <dl
      className={`cell-grid sm:grid-cols-2 ${hasVat ? "lg:grid-cols-3" : "xl:grid-cols-4"}`}
    >
      {facts.map((fact) => (
        <div
          key={fact.label}
          className="flex min-w-0 flex-col gap-2 bg-card px-5 py-4"
        >
          <dt className="eyebrow normal-case tracking-normal">{fact.label}</dt>
          <dd className="min-w-0 text-sm text-foreground">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
