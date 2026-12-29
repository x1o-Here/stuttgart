import { ForbiddenException } from "@nestjs/common";
import type { Tx } from "../audit/audit.js";
import type { AuthUser } from "../auth/index.js";

/** Admins and managers answer change requests, and change paid invoices without asking. */
export const isApprover = (user: AuthUser) => user.role === "admin" || user.role === "manager";

type InvoiceRef = { id: string; status: string };

/**
 * A paid invoice (its details and its payments) is locked for everyone but
 * admins and managers. An approved request opens it to the user who asked,
 * for INVOICE_CHANGE_HOURS.
 */
export async function canChangeInvoice(tx: Pick<Tx, "invoiceChangeRequest">, user: AuthUser, invoice: InvoiceRef) {
    if (invoice.status !== "paid" || isApprover(user)) return true;
    const approval = await tx.invoiceChangeRequest.findFirst({
        where: { invoiceId: invoice.id, requestedById: user.uid, status: "approved", expiresAt: { gt: new Date() } },
        select: { id: true },
    });
    return approval !== null;
}

export async function assertCanChangeInvoice(tx: Tx, user: AuthUser, invoice: InvoiceRef) {
    if (await canChangeInvoice(tx, user, invoice)) return;
    throw new ForbiddenException("This invoice is paid. A manager has to approve the change first.");
}
