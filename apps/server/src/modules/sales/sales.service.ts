import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { formatSequence, invoiceSequence } from "@stuttgart/shared/invoices/invoice-number";
import { roundMoney } from "@stuttgart/shared/invoices/money";
import { type ClientInvoiceStatus, deriveStatusFromBalances } from "@stuttgart/shared/invoices/status";
import type {
    InvoiceSummaryDto,
    invoiceInputSchema,
    invoiceTemplateInputSchema,
    paymentInputSchema,
} from "@stuttgart/shared/schemas/ledger";
import type { z } from "zod";
import { Prisma } from "../../generated/prisma/client.js";
import { PrismaService } from "../../infra/prisma/prisma.service.js";
import { audit, type Tx } from "../audit/audit.js";
import type { AuthUser } from "../auth/index.js";
import { post, unpost } from "../ledger/ledger.primitives.js";
import { assertCanChangeInvoice } from "./invoice-access.js";
import { partyAccountId, postClientInvoice } from "../ledger/party-postings.js";

export type InvoiceBody = z.output<typeof invoiceInputSchema>;
export type TemplateBody = z.output<typeof invoiceTemplateInputSchema>;
export type PaymentBody = z.output<typeof paymentInputSchema>;

const json = (value: unknown) => value as Prisma.InputJsonValue;
const money = (value: unknown) => roundMoney(Number(value) || 0);

@Injectable()
export class SalesService {
    constructor(private readonly prisma: PrismaService) {}

    // ── Invoice template ────────────────────────────────────────────────

    /** Was edit-invoice-template-dialog.tsx (one template per client). */
    saveTemplate(companyId: string, user: AuthUser, clientId: string, input: TemplateBody) {
        return this.prisma.$transaction(async (tx) => {
            const client = await this.client(tx, companyId, clientId);
            const existing = await tx.invoiceTemplate.findUnique({ where: { clientId } });
            const data = { columns: json(input.columns), signing: json(input.signing), supplier: json(input.supplier), settings: json(input.settings) };
            if (existing) {
                await tx.invoiceTemplate.update({ where: { clientId }, data: { ...data, updatedById: user.uid } });
            } else {
                await tx.invoiceTemplate.create({
                    data: { id: `tpl-${clientId}`, clientId, ...data, createdById: user.uid },
                });
            }
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: existing ? "update" : "create",
                description: `${existing ? "Invoice template updated" : "Invoice template created"}: ${client.name}`,
                entityId: clientId,
            });
        });
    }

    // ── Invoices ────────────────────────────────────────────────────────

    /** Was create-invoice-form.tsx (new invoice). */
    createInvoice(companyId: string, user: AuthUser, clientId: string, input: InvoiceBody) {
        return this.withSequenceCheck(input, async (tx) => {
            const client = await this.client(tx, companyId, clientId);
            await this.checkCashMemos(tx, companyId, clientId, input.cashMemoIds);
            const total = await this.checkTotals(tx, companyId, input);
            const invoice = await tx.invoice.create({
                data: {
                    companyId,
                    clientId,
                    ...this.invoiceFields(input),
                    outstandingAmount: total,
                    status: "issued",
                    createdById: user.uid,
                },
            });
            await this.replaceLines(tx, invoice.id, input);
            await this.linkCashMemos(tx, invoice.id, input.cashMemoIds);
            const transactionId = await this.postEntry(tx, invoice, client.name);
            if (transactionId) await tx.invoice.update({ where: { id: invoice.id }, data: { transactionId } });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "create",
                description: `Invoice ${input.taxInvoiceNo} created for ${client.name}`,
                entityId: invoice.id,
            });
            return { id: invoice.id };
        });
    }

    /** Was create-invoice-form.tsx (editing). Outstanding = new total − payments made. */
    updateInvoice(companyId: string, user: AuthUser, clientId: string, invoiceId: string, input: InvoiceBody) {
        return this.withSequenceCheck(input, async (tx) => {
            const client = await this.client(tx, companyId, clientId);
            const invoice = await this.invoice(tx, companyId, clientId, invoiceId);
            await assertCanChangeInvoice(tx, user, invoice);
            await this.checkCashMemos(tx, companyId, clientId, input.cashMemoIds, invoiceId);
            const total = await this.checkTotals(tx, companyId, input);
            const paid = await this.paidOn(tx, invoiceId);
            if (total < paid) {
                throw new BadRequestException(`The total can’t be less than the ${paid.toFixed(2)} already paid.`);
            }
            const outstanding = roundMoney(Math.max(0, total - paid));
            // Invoices issued before invoices were posted stay unposted.
            await unpost(tx, companyId, invoice.transactionId);
            const updated = await tx.invoice.update({
                where: { id: invoiceId },
                data: {
                    ...this.invoiceFields(input),
                    outstandingAmount: outstanding,
                    status: deriveStatusFromBalances(total, outstanding, invoice.status as ClientInvoiceStatus),
                    updatedById: user.uid,
                },
            });
            await this.replaceLines(tx, invoiceId, input);
            await this.linkCashMemos(tx, invoiceId, input.cashMemoIds);
            if (invoice.transactionId) {
                const transactionId = await this.postEntry(tx, updated, client.name);
                await tx.invoice.update({ where: { id: invoiceId }, data: { transactionId } });
            }
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "update",
                description: `Invoice ${input.taxInvoiceNo} updated for ${client.name}`,
                entityId: invoiceId,
            });
            return { id: invoiceId };
        });
    }

    /**
     * The running number for the next invoice: one more than the highest
     * number on a live invoice in any company (deleted invoices free theirs).
     */
    async listAllInvoices(companyId: string): Promise<InvoiceSummaryDto[]> {
        const rows = await this.prisma.invoice.findMany({
            where: { companyId, entityStatus: true },
            include: { client: { select: { name: true } } },
            orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        });
        return rows.map((r) => ({
            id: r.id,
            clientId: r.clientId,
            clientName: r.client.name,
            taxInvoiceNo: r.taxInvoiceNo,
            date: r.date.toISOString(),
            totalIncludingVat: Number(r.totalIncludingVat),
            outstandingAmount: Number(r.outstandingAmount),
            // "overdue" is a leftover database value that nothing sets any more.
            status: r.status === "overdue" ? "issued" : r.status,
        }));
    }

    async nextInvoiceSequence(db: Tx | PrismaService = this.prisma) {
        const { _max } = await db.invoice.aggregate({ where: { entityStatus: true }, _max: { sequenceNo: true } });
        return { sequence: (_max.sequenceNo ?? 0) + 1 };
    }

    /**
     * Every invoice number must end in a running number, and the partial
     * unique index allows one live invoice per running number across all
     * companies. Turn a clash into a message that names the next free one.
     */
    private async withSequenceCheck<T>(input: InvoiceBody, work: (tx: Tx) => Promise<T>): Promise<T> {
        const sequence = invoiceSequence(input.taxInvoiceNo);
        if (sequence === null) {
            throw new BadRequestException("The invoice number must end with its running number, e.g. 0124.");
        }
        try {
            return await this.prisma.$transaction(work);
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
                const { sequence: next } = await this.nextInvoiceSequence();
                throw new ConflictException(
                    `Invoice number ${formatSequence(sequence)} is already used by another invoice. The next free number is ${formatSequence(next)}.`,
                );
            }
            throw error;
        }
    }

    /** Was complete-invoice-dialog.tsx. */
    completeInvoice(companyId: string, user: AuthUser, clientId: string, invoiceId: string) {
        return this.prisma.$transaction(async (tx) => {
            const invoice = await this.invoice(tx, companyId, clientId, invoiceId);
            const canComplete =
                invoice.status !== "paid" &&
                invoice.status !== "cancelled" &&
                money(invoice.outstandingAmount) <= 0 &&
                money(invoice.totalIncludingVat) > 0;
            if (!canComplete) throw new BadRequestException("Only fully paid invoices can be marked as paid.");
            await tx.invoice.update({
                where: { id: invoiceId },
                data: { status: "paid", outstandingAmount: 0, updatedById: user.uid },
            });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "update",
                description: `Invoice ${invoice.taxInvoiceNo} marked as paid`,
                entityId: invoiceId,
            });
        });
    }

    /** Was delete-invoice-dialog.tsx (soft delete, status cancelled). */
    deleteInvoice(companyId: string, user: AuthUser, clientId: string, invoiceId: string) {
        return this.prisma.$transaction(async (tx) => {
            const invoice = await this.invoice(tx, companyId, clientId, invoiceId);
            await assertCanChangeInvoice(tx, user, invoice);
            const payments = await tx.invoicePayment.count({ where: { invoiceId, entityStatus: true } });
            if (payments > 0) throw new BadRequestException("This invoice has payments. Delete its payments first.");
            await unpost(tx, companyId, invoice.transactionId);
            await tx.invoice.update({
                where: { id: invoiceId },
                data: {
                    entityStatus: false,
                    status: "cancelled",
                    transactionId: null,
                    updatedById: user.uid,
                },
            });
            // Unlinking the cash memos puts them back to draft.
            await this.linkCashMemos(tx, invoiceId, []);
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "delete",
                description: `Invoice ${invoice.taxInvoiceNo || invoiceId} deleted`,
                entityId: invoiceId,
            });
        });
    }

    // ── Payments ────────────────────────────────────────────────────────

    /**
     * Was invoice-payment-dialog.tsx. Records (or edits) a payment: posts its
     * ledger entry, updates both balances, and the invoice's outstanding amount
     * and status, all in one SQL transaction.
     */
    savePayment(
        companyId: string,
        user: AuthUser,
        clientId: string,
        invoiceId: string,
        input: PaymentBody,
        paymentId?: string,
    ) {
        return this.prisma.$transaction(async (tx) => {
            const invoice = await this.invoice(tx, companyId, clientId, invoiceId);
            await assertCanChangeInvoice(tx, user, invoice);
            const existing = paymentId
                ? await tx.invoicePayment.findFirst({ where: { id: paymentId, invoiceId, entityStatus: true } })
                : null;
            if (paymentId && !existing) throw new NotFoundException("Payment not found");

            const amount = money(input.amount);
            const total = money(invoice.totalIncludingVat);
            const available = roundMoney(money(invoice.outstandingAmount) + (existing ? money(existing.amount) : 0));
            if (amount > available) throw new BadRequestException(`Amount cannot exceed ${available.toFixed(2)}.`);
            if (input.debitingAccountId !== (await partyAccountId(tx, companyId, { clientId }))) {
                throw new BadRequestException("A client payment must come from the client's own account.");
            }

            if (existing) await unpost(tx, companyId, existing.transactionId);
            const entry = await post(tx, {
                companyId,
                date: input.date,
                amount,
                description: input.description,
                chequeNo: input.chequeNo,
                creditAccountId: input.creditingAccountId,
                debitAccountId: input.debitingAccountId,
                tags: ["invoice-payment", invoice.taxInvoiceNo],
            });

            const fields = {
                transactionId: entry.id,
                date: input.date,
                amount,
                description: input.description,
                chequeNo: input.chequeNo,
            };
            const payment = existing
                ? await tx.invoicePayment.update({
                      where: { id: existing.id },
                      data: { ...fields, updatedById: user.uid },
                  })
                : await tx.invoicePayment.create({ data: { invoiceId, ...fields, createdById: user.uid } });

            const outstanding = roundMoney(available - amount);
            const base = (invoice.status === "paid" ? "partial" : invoice.status) as ClientInvoiceStatus;
            await tx.invoice.update({
                where: { id: invoiceId },
                data: {
                    outstandingAmount: Math.max(0, outstanding),
                    status: deriveStatusFromBalances(total, outstanding, base),
                    updatedById: user.uid,
                },
            });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: existing ? "update" : "create",
                description: existing
                    ? `Payment on invoice ${invoice.taxInvoiceNo} updated`
                    : `Payment of ${amount} added to invoice ${invoice.taxInvoiceNo}`,
                entityId: entry.id,
            });
            return { id: payment.id };
        });
    }

    /** Was delete-invoice-payment-dialog.tsx: payment soft-deleted, its ledger entry removed. */
    deletePayment(companyId: string, user: AuthUser, clientId: string, invoiceId: string, paymentId: string) {
        return this.prisma.$transaction(async (tx) => {
            const invoice = await this.invoice(tx, companyId, clientId, invoiceId);
            await assertCanChangeInvoice(tx, user, invoice);
            const payment = await tx.invoicePayment.findFirst({
                where: { id: paymentId, invoiceId, entityStatus: true },
            });
            if (!payment) throw new NotFoundException("Payment not found");

            const total = money(invoice.totalIncludingVat);
            const outstanding = roundMoney(Math.min(total, money(invoice.outstandingAmount) + money(payment.amount)));
            const base = (invoice.status === "paid" ? "partial" : invoice.status) as ClientInvoiceStatus;

            await unpost(tx, companyId, payment.transactionId);
            await tx.invoicePayment.update({
                where: { id: paymentId },
                data: { entityStatus: false, transactionId: null, updatedById: user.uid },
            });
            await tx.invoice.update({
                where: { id: invoiceId },
                data: {
                    outstandingAmount: outstanding,
                    status: deriveStatusFromBalances(total, outstanding, base),
                    updatedById: user.uid,
                },
            });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "delete",
                description: `Payment of ${money(payment.amount)} removed from invoice ${invoice.taxInvoiceNo}`,
                entityId: payment.transactionId ?? payment.id,
            });
        });
    }

    // ── helpers ──────────────────────────────────────────────────────────

    /** Credit the client's account and debit Sales with the invoice total. */
    private postEntry(
        tx: Tx,
        invoice: { companyId: string; clientId: string; taxInvoiceNo: string; date: Date; totalIncludingVat: Prisma.Decimal },
        clientName: string,
    ) {
        return postClientInvoice(tx, {
            companyId: invoice.companyId,
            clientId: invoice.clientId,
            taxInvoiceNo: invoice.taxInvoiceNo,
            date: invoice.date,
            total: money(invoice.totalIncludingVat),
            partyName: clientName,
        });
    }

    private async client(tx: Tx, companyId: string, clientId: string) {
        const client = await tx.client.findFirst({ where: { id: clientId, companyId, entityStatus: true } });
        if (!client) throw new NotFoundException("Client not found");
        return client;
    }

    private async invoice(tx: Tx, companyId: string, clientId: string, invoiceId: string) {
        const invoice = await tx.invoice.findFirst({
            where: { id: invoiceId, companyId, clientId, entityStatus: true },
        });
        if (!invoice) throw new NotFoundException("Invoice not found");
        return invoice;
    }

    private async paidOn(tx: Tx, invoiceId: string) {
        const sum = await tx.invoicePayment.aggregate({
            where: { invoiceId, entityStatus: true },
            _sum: { amount: true },
        });
        return money(sum._sum.amount);
    }

    /**
     * Line amounts less deductions must add up to the value of supply, and
     * supply + VAT to the total. Companies not registered for VAT charge none.
     */
    private async checkTotals(tx: Tx, companyId: string, input: InvoiceBody) {
        const company = await tx.company.findUniqueOrThrow({ where: { id: companyId }, select: { vatRegistered: true } });
        if (!company.vatRegistered && money(input.vatAmount) !== 0) {
            throw new BadRequestException("This company isn't registered for VAT, so the invoice can't include VAT.");
        }
        const sum = (rows: InvoiceBody["lineItems"]) => rows.reduce((total, line) => total + money(line.amount), 0);
        const lines = roundMoney(sum(input.lineItems) - sum(input.deductions));
        if (input.deductions.length > 0 && lines < 0) {
            throw new BadRequestException("Deductions can't be more than the line amounts.");
        }
        if (Math.abs(lines - money(input.totalAmount)) > 0.01) {
            throw new BadRequestException("Line amounts don't add up to the invoice total.");
        }
        const total = money(input.totalIncludingVat);
        if (Math.abs(money(input.totalAmount) + money(input.vatAmount) - total) > 0.01) {
            throw new BadRequestException("Value of supply plus VAT doesn't equal the total.");
        }
        return total;
    }

    private invoiceFields(input: InvoiceBody) {
        return {
            taxInvoiceNo: input.taxInvoiceNo,
            sequenceNo: invoiceSequence(input.taxInvoiceNo),
            date: input.date,
            deliveryDate: input.delivery.date,
            deliveryAddress: input.delivery.address,
            deliveryReference: input.delivery.reference,
            clientSnapshot: json(input.client),
            templateSnapshot: json(input.template),
            totalAmount: money(input.totalAmount),
            vatAmount: money(input.vatAmount),
            totalIncludingVat: money(input.totalIncludingVat),
        };
    }

    /**
     * An invoice may bill any number of cash memos: live memos of the same
     * client that no other invoice bills yet (editing an invoice may keep its own).
     */
    private async checkCashMemos(
        tx: Tx,
        companyId: string,
        clientId: string,
        cashMemoIds: string[],
        invoiceId?: string,
    ) {
        if (cashMemoIds.length === 0) return;
        const memos = await tx.cashMemo.findMany({
            where: { id: { in: cashMemoIds }, companyId, entityStatus: true },
            include: { invoice: { select: { id: true, taxInvoiceNo: true } } },
        });
        if (memos.length !== cashMemoIds.length) throw new BadRequestException("Cash memo not found.");
        for (const memo of memos) {
            if (memo.clientId !== clientId) {
                throw new BadRequestException(`Cash memo ${formatSequence(memo.billNo)} is for another client.`);
            }
            if (memo.invoice && memo.invoice.id !== invoiceId) {
                throw new ConflictException(
                    `Cash memo ${formatSequence(memo.billNo)} is already on invoice ${memo.invoice.taxInvoiceNo}.`,
                );
            }
        }
    }

    /** Makes `cashMemoIds` exactly the memos this invoice bills; memos dropped go back to draft. */
    private async linkCashMemos(tx: Tx, invoiceId: string, cashMemoIds: string[]) {
        await tx.cashMemo.updateMany({
            where: { invoiceId, id: { notIn: cashMemoIds } },
            data: { invoiceId: null },
        });
        if (cashMemoIds.length > 0) {
            await tx.cashMemo.updateMany({ where: { id: { in: cashMemoIds } }, data: { invoiceId } });
        }
    }

    private async replaceLines(tx: Tx, invoiceId: string, input: InvoiceBody) {
        await tx.invoiceLineItem.deleteMany({ where: { invoiceId } });
        const rows = (lines: InvoiceBody["lineItems"], isDeduction: boolean) =>
            lines.map((line, index) => ({
                invoiceId,
                isDeduction,
                position: index + 1,
                date: line.date,
                vehicleNo: line.vehicleNo,
                description: line.description,
                quantity: line.quantity,
                rate: money(line.rate),
                amount: money(line.amount),
                customValues: json(line.customValues),
            }));
        await tx.invoiceLineItem.createMany({
            data: [...rows(input.lineItems, false), ...rows(input.deductions, true)],
        });
    }
}
