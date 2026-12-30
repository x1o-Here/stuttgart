"use client";

import { Pencil } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import type * as React from "react";
import { DotMeter } from "@/components/shared/dots";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { TableCaption } from "@/components/shared/ruled-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useSupplier,
  useSupplierInvoice,
  useSupplierPayments,
} from "@/hooks/use-suppliers";
import { formatDate } from "@/lib/helpers/format-date";
import { roundMoney, VAT_RATE } from "@/lib/invoices/money";
import { SUPPLIER_INVOICE_STATUS_META } from "@/lib/suppliers/supplier-model";
import { DeleteSupplierInvoiceDialog } from "./components/delete-supplier-invoice-dialog";
import { DeleteSupplierPaymentDialog } from "./components/delete-supplier-payment-dialog";
import { SupplierPaymentDialog } from "./components/supplier-payment-dialog";

const money = (value: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const TH =
  "font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-muted-foreground first:pl-4 last:pr-4 md:first:pl-6 md:last:pr-6";
const TD = "py-2.5 first:pl-4 last:pr-4 md:first:pl-6 md:last:pr-6";

function Money({ value, strong }: { value: number; strong?: boolean }) {
  return (
    <span className="flex items-baseline gap-2">
      <span className="font-mono text-xs text-muted-foreground">LKR</span>
      <span
        className={`font-mono tabular-nums ${
          strong ? "text-2xl font-light text-foreground" : "text-base"
        }`}
      >
        {money(value)}
      </span>
    </span>
  );
}

export default function SupplierInvoicePage() {
  const { id, invoiceId } = useParams<{ id: string; invoiceId: string }>();
  const router = useRouter();
  // Set by the new-invoice form: ask for a payment once, then drop it.
  const askToPay = useSearchParams().get("pay") === "1";
  const { supplier, loading, error } = useSupplier(id);
  const {
    invoice,
    loading: invoiceLoading,
    error: invoiceError,
  } = useSupplierInvoice(id, invoiceId);
  const {
    payments,
    loading: paymentsLoading,
    error: paymentsError,
  } = useSupplierPayments(id, invoiceId);

  if (error || invoiceError) {
    return (
      <LoadError
        variant="page"
        what="this invoice"
        back={{ href: `/suppliers/${id}`, label: "supplier" }}
      />
    );
  }

  if (loading || invoiceLoading) {
    return (
      <div className="p-4 md:p-8">
        <LoadingState
          message="Loading invoice..."
          variant="skeleton"
          rows={6}
        />
      </div>
    );
  }

  if (!supplier || !invoice) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        <span className="eyebrow">Not found</span>
        <p className="heading text-2xl">
          <span className="text-muted-foreground">This invoice</span> doesn’t
          exist.
        </p>
        <Link
          href={supplier ? `/suppliers/${supplier.id}` : "/suppliers"}
          className="font-mono text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Back to supplier
        </Link>
      </div>
    );
  }

  const meta = SUPPLIER_INVOICE_STATUS_META[invoice.status];
  const paid = roundMoney(
    invoice.totalIncludingVat - invoice.outstandingAmount,
  );
  // No input VAT was claimed when the company isn't registered for VAT.
  const hasVat = invoice.vatAmount !== 0 || invoice.totalIncludingVat === 0;
  const facts: { label: string; value: React.ReactNode }[] = [
    {
      label: "Date",
      value: (
        <span className="font-mono">
          {invoice.date.getTime() ? formatDate(invoice.date) : "–"}
        </span>
      ),
    },
    ...(hasVat
      ? [
          {
            label: "Bill amount",
            value: <Money value={invoice.billAmount} />,
          },
          {
            label: `VAT (${Math.round(VAT_RATE * 100)}%)`,
            value: <Money value={invoice.vatAmount} />,
          },
          {
            label: "Total incl. VAT",
            value: <Money value={invoice.totalIncludingVat} />,
          },
        ]
      : [
          {
            label: "Total",
            value: <Money value={invoice.totalIncludingVat} />,
          },
        ]),
    {
      label: "Paid",
      value: (
        <span className="flex flex-col gap-2.5">
          <Money value={paid} />
          <DotMeter
            value={paid}
            max={invoice.totalIncludingVat}
            label="Share of the invoice paid"
            rows={2}
          />
        </span>
      ),
    },
    {
      label: "Outstanding",
      value: <Money value={invoice.outstandingAmount} strong />,
    },
  ];

  return (
    <div className="page">
      <PageHeader
        back={{ href: `/suppliers/${supplier.id}`, label: supplier.name }}
        eyebrow={`${supplier.name} · Purchase invoice`}
        lead={hasVat ? "Tax invoice" : "Invoice"}
        title={<span className="font-mono">{invoice.taxInvoiceNo}</span>}
        description={`${invoice.lineItems.length} ${
          invoice.lineItems.length === 1 ? "item" : "items"
        }`}
        actions={
          <>
            <Badge variant={meta.variant}>{meta.label}</Badge>
            <Button variant="outline" asChild>
              <Link
                href={`/suppliers/${supplier.id}/invoices/${invoice.id}/edit`}
              >
                <Pencil />
                Edit
              </Link>
            </Button>
            <DeleteSupplierInvoiceDialog
              supplier={supplier}
              invoice={invoice}
              // Until the payments are known, treat it as paid: don't offer Delete.
              hasPayments={
                paymentsLoading || paymentsError || payments.length > 0
              }
            />
          </>
        }
      />

      <dl className="cell-grid sm:grid-cols-2 lg:grid-cols-3">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="flex min-w-0 flex-col gap-2 bg-card px-5 py-4"
          >
            <dt className="eyebrow normal-case tracking-normal">
              {fact.label}
            </dt>
            <dd className="min-w-0 text-sm text-foreground">{fact.value}</dd>
          </div>
        ))}
      </dl>

      <section className="flex flex-col">
        <div className="px-4 py-3 md:px-6">
          <TableCaption label="Items" count={invoice.lineItems.length} />
        </div>
        <div className="overflow-x-auto border-t">
          <Table>
            <TableHeader className="bg-surface-muted">
              <TableRow className="hover:bg-transparent">
                <TableHead className={`w-16 ${TH}`}>No</TableHead>
                <TableHead className={TH}>Description</TableHead>
                <TableHead className={`w-32 text-right ${TH}`}>
                  Quantity
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoice.lineItems.map((line, index) => (
                <TableRow key={line.id} className="hover:bg-surface-muted">
                  <TableCell
                    className={`font-mono text-xs tabular-nums text-muted-foreground ${TD}`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </TableCell>
                  <TableCell className={`whitespace-normal ${TD}`}>
                    {line.description}
                  </TableCell>
                  <TableCell
                    className={`text-right font-mono tabular-nums ${TD}`}
                  >
                    {line.quantity}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="flex min-h-[16rem] flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <TableCaption
            label="Payments"
            count={
              paymentsLoading || paymentsError ? undefined : payments.length
            }
          />
          <SupplierPaymentDialog
            supplier={supplier}
            invoice={invoice}
            autoOpen={askToPay && invoice.outstandingAmount > 0}
            onAutoOpened={() =>
              router.replace(`/suppliers/${id}/invoices/${invoiceId}`)
            }
          />
        </div>
        {paymentsLoading ? (
          <div className="px-4 pb-4">
            <LoadingState message="Loading payments..." variant="compact" />
          </div>
        ) : paymentsError ? (
          <LoadError what="this invoice’s payments" className="border-t" />
        ) : payments.length === 0 ? (
          <p className="border-t px-4 py-6 text-sm text-muted-foreground md:px-6">
            No payments recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto border-t">
            <Table>
              <TableHeader className="bg-surface-muted">
                <TableRow className="hover:bg-transparent">
                  <TableHead className={TH}>Date</TableHead>
                  <TableHead className={TH}>Description</TableHead>
                  <TableHead className={TH}>Cheque no</TableHead>
                  <TableHead className={TH}>From Account</TableHead>
                  <TableHead className={`text-right ${TH}`}>
                    Amount (LKR)
                  </TableHead>
                  <TableHead className={TH}>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.id} className="hover:bg-surface-muted">
                    <TableCell
                      className={`font-mono text-xs tabular-nums text-muted-foreground ${TD}`}
                    >
                      {payment.date.getTime() ? formatDate(payment.date) : "–"}
                    </TableCell>
                    <TableCell className={`whitespace-normal ${TD}`}>
                      {payment.description || "–"}
                    </TableCell>
                    <TableCell className={`font-mono text-xs ${TD}`}>
                      {payment.chequeNo || "–"}
                    </TableCell>
                    <TableCell className={TD}>
                      {payment.debitingAccountName || "–"}
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono tabular-nums ${TD}`}
                    >
                      {money(payment.amount)}
                    </TableCell>
                    <TableCell className={TD}>
                      <div className="flex items-center justify-end gap-0.5">
                        <SupplierPaymentDialog
                          supplier={supplier}
                          invoice={invoice}
                          payment={payment}
                        />
                        <DeleteSupplierPaymentDialog
                          supplier={supplier}
                          invoiceId={invoice.id}
                          payment={payment}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
