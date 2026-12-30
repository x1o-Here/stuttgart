import type { AuditRecordRef } from "@stuttgart/shared/schemas/identity";
import type { PrismaService } from "../../infra/prisma/prisma.service.js";

/**
 * What each audit entry's `entityId` points at. The entry doesn't say which
 * table, so every kind with a page of its own is looked up. IDs that aren't
 * found (deleted, or no page) are left out. A payment opens its invoice, any
 * other transaction the account it was recorded from.
 */
export async function findRecords(prisma: PrismaService, entityIds: string[]): Promise<Map<string, AuditRecordRef>> {
    const ids = [...new Set(entityIds)];
    const found = new Map<string, AuditRecordRef>();
    if (ids.length === 0) return found;

    const live = { where: { id: { in: ids }, entityStatus: true }, select: { id: true } } as const;
    const byTransaction = { transactionId: { in: ids } };
    const [
        transactions,
        clients,
        suppliers,
        accounts,
        vehicles,
        charts,
        series,
        memos,
        reports,
        invoices,
        supplierInvoices,
        payments,
        supplierPayments,
    ] = await Promise.all([
        prisma.transaction.findMany({
            where: { id: { in: ids } },
            select: { id: true, debitAccountId: true, creditAccountId: true },
        }),
        prisma.client.findMany(live),
        prisma.supplier.findMany(live),
        prisma.account.findMany(live),
        prisma.vehicle.findMany(live),
        prisma.runningChart.findMany(live),
        prisma.tripSeries.findMany(live),
        prisma.cashMemo.findMany(live),
        prisma.report.findMany({ where: { id: { in: ids } }, select: { id: true } }),
        prisma.invoice.findMany({
            where: { entityStatus: true, OR: [{ id: { in: ids } }, byTransaction] },
            select: { id: true, clientId: true, transactionId: true },
        }),
        prisma.supplierInvoice.findMany({
            where: { entityStatus: true, OR: [{ id: { in: ids } }, byTransaction] },
            select: { id: true, supplierId: true, transactionId: true },
        }),
        prisma.invoicePayment.findMany({
            where: { ...byTransaction, invoice: { entityStatus: true } },
            select: { transactionId: true, invoice: { select: { id: true, clientId: true } } },
        }),
        prisma.supplierPayment.findMany({
            where: { ...byTransaction, supplierInvoice: { entityStatus: true } },
            select: { transactionId: true, supplierInvoice: { select: { id: true, supplierId: true } } },
        }),
    ]);

    // First, so an invoice or payment below replaces the plain transaction.
    for (const row of transactions) {
        const id = row.debitAccountId ?? row.creditAccountId;
        if (id) found.set(row.id, { kind: "account", id });
    }
    const simple = { client: clients, supplier: suppliers, account: accounts, vehicle: vehicles, report: reports };
    const documents = { "running-chart": charts, "trip-series": series, "cash-memo": memos };
    for (const [kind, rows] of Object.entries({ ...simple, ...documents })) {
        for (const { id } of rows) found.set(id, { kind: kind as AuditRecordRef["kind"], id });
    }
    for (const { id, clientId, transactionId } of invoices) {
        const ref: AuditRecordRef = { kind: "client-invoice", id, parentId: clientId };
        found.set(id, ref);
        if (transactionId) found.set(transactionId, ref);
    }
    for (const { id, supplierId, transactionId } of supplierInvoices) {
        const ref: AuditRecordRef = { kind: "supplier-invoice", id, parentId: supplierId };
        found.set(id, ref);
        if (transactionId) found.set(transactionId, ref);
    }
    for (const { transactionId, invoice } of payments) {
        if (transactionId) found.set(transactionId, { kind: "client-invoice", id: invoice.id, parentId: invoice.clientId });
    }
    for (const { transactionId, supplierInvoice } of supplierPayments) {
        if (transactionId) {
            found.set(transactionId, {
                kind: "supplier-invoice",
                id: supplierInvoice.id,
                parentId: supplierInvoice.supplierId,
            });
        }
    }
    return found;
}
