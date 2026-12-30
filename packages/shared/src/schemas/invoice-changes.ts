import { z } from "zod";

/** How long an approved request lets its user change the paid invoice. */
export const INVOICE_CHANGE_HOURS = 24;

/** POST /companies/:companyId/invoices/:invoiceId/change-requests */
export const invoiceChangeRequestSchema = z.object({
  reason: z.string().trim().min(1, "Say what needs to change").max(500, "Too long"),
});
export type InvoiceChangeRequestInput = z.infer<typeof invoiceChangeRequestSchema>;

/** POST /companies/:companyId/invoice-change-requests/:id/decide */
export const invoiceChangeDecisionSchema = z.object({
  approve: z.boolean(),
  note: z.string().trim().max(500, "Too long"),
});
export type InvoiceChangeDecision = z.infer<typeof invoiceChangeDecisionSchema>;

export type InvoiceChangeRequestDto = {
  id: string;
  companyId: string;
  companyName: string;
  invoiceId: string;
  clientId: string;
  clientName: string;
  taxInvoiceNo: string;
  reason: string;
  status: "pending" | "approved" | "declined";
  requestedBy: string;
  /** The signed-in user made this request. */
  mine: boolean;
  createdAt: string;
  /** Empty while pending. */
  decidedBy: string;
  decidedAt: string | null;
  /** The manager's note, usually why it was declined. */
  note: string;
  /** End of the time an approval gives. */
  expiresAt: string | null;
};

/** GET /companies/:companyId/invoices/:invoiceId/change-access */
export type InvoiceChangeAccessDto = {
  canChange: boolean;
  /** Admins and managers change paid invoices without asking. */
  isApprover: boolean;
  /** The signed-in user's latest request for this invoice. */
  request: InvoiceChangeRequestDto | null;
};

/** GET /notifications */
export type NotificationsDto = {
  /** Requests waiting for an answer first, then the latest answered ones. */
  items: InvoiceChangeRequestDto[];
  /** Requests this user should answer, plus answers they haven't seen. */
  unread: number;
};
