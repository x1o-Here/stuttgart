import type { ReactNode } from "react";
import { formatInvoiceDate } from "@/lib/helpers/format-date";
import type {
  ClientSnapshot,
  DeliveryDetails,
  InvoiceLineItem,
  InvoiceStatus,
  InvoiceTemplate,
  TemplateColumn,
} from "../invoice-model";
import {
  amountInWords,
  calculateInvoiceTotals,
  sumAmounts,
} from "../invoice-model";
import { INVOICE_PAPER } from "./invoice-paper";

type InvoicePreviewProps = {
  template: InvoiceTemplate;
  client: ClientSnapshot;
  taxInvoiceNo?: string;
  invoiceDate?: Date;
  delivery?: DeliveryDetails;
  lineItems?: InvoiceLineItem[];
  /** Rows subtracted from the line items, listed below them. */
  deductions?: InvoiceLineItem[];
  /** Total value of supply: line amounts less deductions, before VAT. */
  totalAmount?: number;
  status?: InvoiceStatus;
  preview?: boolean;
  /** Lays the page out at its exact print size, with the first-page top gap. */
  exportTopGap?: boolean;
  /** false: no VAT lines, titled "Invoice" (company not registered for VAT). */
  vatRegistered?: boolean;
  /** Who cheques are made out to; the supplier on the invoice when not given. */
  chequePayee?: string;
};

function formatAmount(value: number) {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function displayCustomValue(
  column: TemplateColumn,
  value: string | number | undefined,
) {
  if (value === undefined || value === "") return "—";
  if (column.type === "decimal" && typeof value === "number") {
    return formatAmount(value);
  }
  if (column.type === "date") {
    const date = new Date(String(value));
    return Number.isNaN(date.getTime())
      ? String(value)
      : formatInvoiceDate(date);
  }
  return String(value);
}

function displayCell(
  column: TemplateColumn,
  item: InvoiceLineItem,
  rowIndex: number,
) {
  switch (column.key) {
    case "no":
      return rowIndex + 1;
    case "date":
      return formatInvoiceDate(item.date);
    case "vehicleNo":
      return item.vehicleNo || "—";
    case "description":
      return item.description || "—";
    case "quantity":
      return item.quantity.toLocaleString(undefined, {
        maximumFractionDigits: 4,
      });
    case "rate":
      return formatAmount(item.rate);
    case "amount":
      return formatAmount(item.amount);
    default:
      return displayCustomValue(column, item.customValues[column.key]);
  }
}

function InvoiceBox({
  children,
  className = "",
  title,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <div className={`border border-zinc-800 ${className}`}>
      {title ? (
        <div className="border-b border-zinc-800 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider">
          {title}
        </div>
      ) : null}
      <div className="px-2 py-1.5">{children}</div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2 text-[11px] leading-relaxed">
      <span className="text-zinc-600">{label}:</span>
      <span className="whitespace-pre-wrap">{value || "—"}</span>
    </div>
  );
}

export default function InvoicePreview({
  template,
  client,
  taxInvoiceNo,
  invoiceDate,
  delivery,
  lineItems = [],
  deductions = [],
  totalAmount = 0,
  status,
  preview = false,
  exportTopGap = false,
  vatRegistered = true,
  chequePayee = "",
}: InvoicePreviewProps) {
  const columns = template.columns;
  const rows =
    preview && lineItems.length === 0
      ? [null, null, null, null, null]
      : lineItems;
  const totals = calculateInvoiceTotals(totalAmount, vatRegistered);
  const payee = chequePayee || template.supplier.name;

  return (
    <div
      className="mx-auto"
      style={
        // Exports need the true paper width, even on a narrow screen.
        exportTopGap
          ? { width: `${INVOICE_PAPER.widthIn}in` }
          : { width: "100%", maxWidth: `${INVOICE_PAPER.widthIn}in` }
      }
    >
      {/* Letter page */}
      <div
        data-invoice-paper
        className={`font-mono bg-white text-zinc-900 ${
          exportTopGap ? "" : "shadow-sm border border-zinc-200"
        }`}
        style={{
          minHeight: `${INVOICE_PAPER.heightIn}in`,
          padding: `${INVOICE_PAPER.marginYIn}in ${INVOICE_PAPER.marginXIn}in`,
        }}
      >
        {exportTopGap ? (
          <div
            aria-hidden
            style={{ height: `${INVOICE_PAPER.firstPageTopGapIn}in` }}
            className="shrink-0"
          />
        ) : null}

        <div className="mb-3 px-2 py-2">
          <h1 className="text-center text-base font-bold tracking-wide uppercase">
            {vatRegistered ? "Tax Invoice" : "Invoice"}
          </h1>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-3">
          <InvoiceBox>
            <DetailRow
              label="Date of Invoice"
              value={formatInvoiceDate(invoiceDate)}
            />
          </InvoiceBox>
          <InvoiceBox>
            <DetailRow
              label={vatRegistered ? "Tax Invoice No" : "Invoice No"}
              value={taxInvoiceNo || "—"}
            />
          </InvoiceBox>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-3">
          <InvoiceBox>
            <div className="space-y-0.5">
              <DetailRow
                label="Supplier's TIN"
                value={template.supplier.vatNo}
              />
              <div className="grid grid-cols-[auto_1fr] gap-x-2 text-[11px] leading-relaxed">
                <span className="text-zinc-600">Supplier&apos;s Name:</span>
                <div>
                  <span>{template.supplier.name || "—"}</span>
                  {template.supplier.address?.trim() ? (
                    <p className="whitespace-pre-wrap">
                      {template.supplier.address}
                    </p>
                  ) : null}
                </div>
              </div>
              <DetailRow
                label="Telephone No"
                value={template.supplier.contactNo}
              />
            </div>
          </InvoiceBox>
          <InvoiceBox>
            <div className="space-y-0.5">
              <DetailRow label="VAT No" value={client.vatNo} />
              <DetailRow label="Purchaser's Name" value={client.name} />
              <DetailRow label="Address" value={client.address} />
            </div>
          </InvoiceBox>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-3">
          <InvoiceBox>
            <DetailRow
              label="Date of Delivery"
              value={formatInvoiceDate(delivery?.date)}
            />
          </InvoiceBox>
          <InvoiceBox>
            <DetailRow
              label="Place of Supply"
              value={delivery?.address || ""}
            />
          </InvoiceBox>
          {preview || delivery?.reference?.trim() ? (
            <InvoiceBox className="col-span-2">
              <DetailRow
                label="Additional information if any"
                value={delivery?.reference || ""}
              />
            </InvoiceBox>
          ) : null}
        </div>

        <div className={`mt-5 mb-4 ${exportTopGap ? "" : "overflow-x-auto"}`}>
          <table
            data-invoice-table
            className="w-full border-collapse text-[11px]"
          >
            <thead>
              <tr className="border-y border-zinc-800">
                {columns.map((column) => (
                  <th
                    key={column.id}
                    className="px-1.5 py-2 text-left font-semibold"
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((item, rowIndex) => (
                <tr
                  key={item ? `${item.no}-${rowIndex}` : `empty-${rowIndex}`}
                  data-invoice-table-row
                  className="border-b border-zinc-200"
                >
                  {columns.map((column) => (
                    <td key={column.id} className="px-1.5 py-1.5 align-top">
                      {item ? displayCell(column, item, rowIndex) : "\u00A0"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {deductions.length > 0 ? (
              <tbody>
                <tr
                  data-invoice-deductions-heading
                  className="border-b border-zinc-800"
                >
                  <th
                    colSpan={columns.length}
                    className="px-1.5 pt-5 pb-2 text-left font-semibold"
                  >
                    Deductions
                  </th>
                </tr>
                {deductions.map((item, rowIndex) => (
                  <tr
                    key={`${item.no}-${rowIndex}`}
                    data-invoice-table-row
                    className="border-b border-zinc-200"
                  >
                    {columns.map((column) => (
                      <td key={column.id} className="px-1.5 py-1.5 align-top">
                        {displayCell(column, item, rowIndex)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ) : null}
          </table>
        </div>

        <div
          data-invoice-totals
          className="mb-4 w-full space-y-1.5 text-[11px]"
        >
          {deductions.length > 0 ? (
            <>
              <div className="flex justify-between gap-4 border-b border-zinc-200 py-1">
                <span>Sub total</span>
                <span className="tabular-nums">
                  {formatAmount(sumAmounts(lineItems))}
                </span>
              </div>
              <div className="flex justify-between gap-4 border-b border-zinc-200 py-1">
                <span>Less: Deductions</span>
                <span className="tabular-nums">
                  ({formatAmount(sumAmounts(deductions))})
                </span>
              </div>
            </>
          ) : null}
          <div className="flex justify-between gap-4 border-b border-zinc-200 py-1">
            <span>Total Value of Supply</span>
            <span className="tabular-nums">
              {formatAmount(totals.supplyValue)}
            </span>
          </div>
          {vatRegistered ? (
            <div className="flex justify-between gap-4 border-b border-zinc-200 py-1">
              <span>VAT Amount (Total value of supply @ 18%)</span>
              <span className="tabular-nums">
                {formatAmount(totals.vatAmount)}
              </span>
            </div>
          ) : null}
          <div className="flex justify-between gap-4 border-b border-zinc-800 py-1.5 font-semibold">
            <span>
              {vatRegistered ? "Total amount including VAT" : "Total amount"}
            </span>
            <span className="tabular-nums">
              {formatAmount(totals.totalIncludingVat)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <p className="text-zinc-600">Total amount in words</p>
            <p className="font-medium leading-snug">
              {amountInWords(totals.totalIncludingVat)}
            </p>
          </div>
        </div>

        <div data-invoice-closing>
          <p className="mb-6 text-[11px] leading-relaxed text-zinc-700">
            Please make an arrangement to pay the above mentioned bill amount.
            <br />
            {payee ? (
              <>
                Cheques should be drawn in favour &quot;{payee}&quot;
                <br />
              </>
            ) : null}
            <br />
            Thanking you
            <br />
            Yours faithfully
          </p>

          <div className="mt-auto grid grid-cols-2 gap-12 pt-12">
            <div className="border-t border-zinc-800 pt-2 text-center text-[11px]">
              <p className="min-h-5 font-medium">
                {template.signing.leftName || "\u00A0"}
              </p>
              <p className="text-zinc-600">
                {template.signing.leftLabel || "Prepared by"}
              </p>
            </div>
            <div className="border-t border-zinc-800 pt-2 text-center text-[11px]">
              <p className="min-h-5 font-medium">
                {template.signing.rightName || "\u00A0"}
              </p>
              <p className="text-zinc-600">
                {template.signing.rightLabel || "Authorized by"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
