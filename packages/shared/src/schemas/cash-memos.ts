import { z } from "zod";
import type { TripRecordKind } from "../running-charts/status.js";

/** Cash memo form, and the body of POST/PATCH /companies/:c/cash-memos. */
export const cashMemoInputSchema = z.object({
  billNo: z.coerce
    .number()
    .int("Memo no must be a whole number")
    .min(1, "Memo no must be 1 or more")
    .max(9999, "Memo no is at most 4 digits"),
  date: z.coerce.date({ error: "Enter a valid date" }),
  vehicleId: z.string().min(1, "Vehicle is required"),
  clientId: z.string().min(1, "Client is required"),
  /** Trips on this memo, in display order. */
  tripIds: z
    .array(z.string().min(1))
    .min(1, "Add at least one trip")
    .refine((ids) => new Set(ids).size === ids.length, "A trip is listed twice"),
});
export type CashMemoInput = z.input<typeof cashMemoInputSchema>;
export type CashMemoParsed = z.output<typeof cashMemoInputSchema>;

/** A trip on a cash memo, with the trip record it comes from. */
export type CashMemoTripDto = {
  id: string;
  source: { kind: TripRecordKind; id: string; serialNo: number };
  tripNo: number;
  date: string;
  company: string;
  start: string;
  end: string;
  weightTons: number | null;
  billNo: string;
  crnNo: string;
};

/** Draft until an invoice bills it; then invoiced (and locked). */
export type CashMemoStatus = "draft" | "invoiced";

/** The invoice billing a memo. */
export type CashMemoInvoiceRef = { id: string; clientId: string; taxInvoiceNo: string };

/** How to change a memo that's on an invoice. Unticking it asks whether its rows go too. */
export const memoOnInvoiceMessage = (taxInvoiceNo: string) =>
  `On invoice ${taxInvoiceNo}. To change this memo, edit that invoice, untick the memo and remove its rows when asked. If the invoice is fully paid, a manager has to approve that first.`;

export type CashMemoDto = {
  id: string;
  status: CashMemoStatus;
  invoice: CashMemoInvoiceRef | null;
  billNo: number;
  date: string;
  vehicleId: string;
  vehicleName: string;
  clientId: string;
  clientName: string;
  trips: CashMemoTripDto[];
  createdAt: string;
};

export type CashMemoSummaryDto = {
  id: string;
  status: CashMemoStatus;
  invoice: CashMemoInvoiceRef | null;
  billNo: number;
  date: string;
  vehicleId: string;
  vehicleName: string;
  clientId: string;
  clientName: string;
  tripCount: number;
};

export type CashMemoFormDefaultsDto = { nextBillNo: number };
