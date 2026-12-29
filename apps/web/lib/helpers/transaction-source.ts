import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";

/** The document that made a ledger entry; the entry is changed only there. */
export type TransactionSource = { label: string; href: string };

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Reads the document link off a raw ledger entry; null for a typed-in one. */
export function transactionSource(
  t: Record<string, unknown>,
): TransactionSource | undefined {
  const invoiceNo = text(t.invoiceNo) || "without a number";
  const payment = t.paymentId ? "a payment on " : "";
  if (t.runningChartId) {
    return {
      label: `From running chart ${formatSequence(Number(t.runningChartNo))}`,
      href: `/running-charts/${t.runningChartId}`,
    };
  }
  if (t.supplierInvoiceId) {
    return {
      label: `From ${payment}supplier invoice ${invoiceNo}`,
      href: `/suppliers/${t.supplierId}/invoices/${t.supplierInvoiceId}`,
    };
  }
  if (t.invoiceId && t.clientId) {
    return {
      label: `From ${payment}invoice ${invoiceNo}`,
      href: `/clients/${t.clientId}/invoices/${t.invoiceId}`,
    };
  }
  if (t.vatPaymentId) {
    return {
      label: `From VAT payment ${text(t.vatQuarter)}`.trim(),
      href: "/reports?tab=vat",
    };
  }
  return undefined;
}
