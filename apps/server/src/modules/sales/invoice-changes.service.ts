import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import {
    INVOICE_CHANGE_HOURS,
    type InvoiceChangeAccessDto,
    type InvoiceChangeDecision,
    type InvoiceChangeRequestDto,
    type NotificationsDto,
} from "@stuttgart/shared/schemas/invoice-changes";
import { Prisma } from "../../generated/prisma/client.js";
import { PrismaService } from "../../infra/prisma/prisma.service.js";
import { audit, type Tx } from "../audit/audit.js";
import type { AuthUser } from "../auth/index.js";
import { canChangeInvoice, isApprover } from "./invoice-access.js";

const include = {
    company: { select: { name: true } },
    invoice: { select: { clientId: true, taxInvoiceNo: true, client: { select: { name: true } } } },
    requestedBy: { select: { username: true } },
    decidedBy: { select: { username: true } },
} satisfies Prisma.InvoiceChangeRequestInclude;
type Row = Prisma.InvoiceChangeRequestGetPayload<{ include: typeof include }>;

/** Answered requests kept on the Notifications page. */
const ANSWERED_SHOWN = 50;

/** Requests to change paid invoices, and the answers to them. */
@Injectable()
export class InvoiceChangesService {
    constructor(private readonly prisma: PrismaService) {}

    async access(companyId: string, user: AuthUser, invoiceId: string): Promise<InvoiceChangeAccessDto> {
        const invoice = await this.invoice(this.prisma, companyId, invoiceId);
        const request = await this.prisma.invoiceChangeRequest.findFirst({
            where: { invoiceId, requestedById: user.uid },
            orderBy: { createdAt: "desc" },
            include,
        });
        return {
            canChange: await canChangeInvoice(this.prisma, user, invoice),
            isApprover: isApprover(user),
            request: request ? toDto(request, user) : null,
        };
    }

    async request(companyId: string, user: AuthUser, invoiceId: string, reason: string) {
        try {
            return await this.prisma.$transaction(async (tx) => {
                const invoice = await this.invoice(tx, companyId, invoiceId);
                if (await canChangeInvoice(tx, user, invoice)) {
                    throw new BadRequestException("You can already change this invoice.");
                }
                const row = await tx.invoiceChangeRequest.create({
                    data: { companyId, invoiceId, reason, requestedById: user.uid },
                    include,
                });
                await audit(tx, {
                    userId: user.uid,
                    companyId,
                    action: "create",
                    description: `Asked to change paid invoice ${invoice.taxInvoiceNo}: ${reason}`,
                    entityId: invoiceId,
                });
                return toDto(row, user);
            });
        } catch (error) {
            // The partial unique index allows one open request per user and invoice.
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
                throw new ConflictException("You have already asked to change this invoice.");
            }
            throw error;
        }
    }

    decide(companyId: string, user: AuthUser, id: string, { approve, note }: InvoiceChangeDecision) {
        return this.prisma.$transaction(async (tx) => {
            const now = new Date();
            // Only a pending request can be answered, so two managers can't both answer it.
            const { count } = await tx.invoiceChangeRequest.updateMany({
                where: { id, companyId, status: "pending" },
                data: {
                    status: approve ? "approved" : "declined",
                    note,
                    decidedById: user.uid,
                    decidedAt: now,
                    expiresAt: approve ? new Date(now.getTime() + INVOICE_CHANGE_HOURS * 3_600_000) : null,
                },
            });
            const row = await tx.invoiceChangeRequest.findFirst({ where: { id, companyId }, include });
            if (!row) throw new NotFoundException("Request not found");
            if (count === 0) {
                throw new ConflictException(`${row.decidedBy?.username ?? "Someone"} has already ${row.status} this request.`);
            }
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "update",
                description: `${approve ? "Approved" : "Declined"} ${row.requestedBy.username}'s change to paid invoice ${row.invoice.taxInvoiceNo}${note ? `: ${note}` : ""}`,
                entityId: row.invoiceId,
            });
            return toDto(row, user);
        });
    }

    /** Approvers see every request in their companies; others see their own. */
    async notifications(user: AuthUser): Promise<NotificationsDto> {
        const where: Prisma.InvoiceChangeRequestWhereInput = {
            companyId: { in: user.companyIds },
            invoice: { entityStatus: true },
            ...(isApprover(user) ? {} : { requestedById: user.uid }),
        };
        const [pending, answered, unseen] = await Promise.all([
            this.prisma.invoiceChangeRequest.findMany({
                where: { ...where, status: "pending" },
                orderBy: { createdAt: "desc" },
                include,
            }),
            this.prisma.invoiceChangeRequest.findMany({
                where: { ...where, status: { not: "pending" } },
                orderBy: { decidedAt: "desc" },
                take: ANSWERED_SHOWN,
                include,
            }),
            this.prisma.invoiceChangeRequest.count({ where: { ...where, ...this.unseen(user) } }),
        ]);
        return {
            items: [...pending, ...answered].map((row) => toDto(row, user)),
            unread: unseen + (isApprover(user) ? pending.length : 0),
        };
    }

    /** The user opened the Notifications page: the answers they got are no longer new. */
    async markSeen(user: AuthUser) {
        await this.prisma.invoiceChangeRequest.updateMany({ where: this.unseen(user), data: { seenAt: new Date() } });
    }

    private unseen(user: AuthUser) {
        return { requestedById: user.uid, status: { not: "pending" }, seenAt: null } satisfies Prisma.InvoiceChangeRequestWhereInput;
    }

    private async invoice(tx: Pick<Tx, "invoice">, companyId: string, invoiceId: string) {
        const invoice = await tx.invoice.findFirst({
            where: { id: invoiceId, companyId, entityStatus: true },
            select: { id: true, status: true, taxInvoiceNo: true },
        });
        if (!invoice) throw new NotFoundException("Invoice not found");
        return invoice;
    }
}

function toDto(row: Row, user: AuthUser): InvoiceChangeRequestDto {
    return {
        id: row.id,
        companyId: row.companyId,
        companyName: row.company.name,
        invoiceId: row.invoiceId,
        clientId: row.invoice.clientId,
        clientName: row.invoice.client.name,
        taxInvoiceNo: row.invoice.taxInvoiceNo,
        reason: row.reason,
        status: row.status,
        requestedBy: row.requestedBy.username,
        mine: row.requestedById === user.uid,
        createdAt: row.createdAt.toISOString(),
        decidedBy: row.decidedBy?.username ?? "",
        decidedAt: row.decidedAt?.toISOString() ?? null,
        note: row.note,
        expiresAt: row.expiresAt?.toISOString() ?? null,
    };
}
