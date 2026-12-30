/**
 * Cash memos: a bill grouping trips (of running charts and trip series) for one customer (client)
 * and vehicle. A memo's rows are the trips whose `cashMemoId` points at it,
 * so a trip can be on only one memo. No ledger entries yet.
 *
 * A memo is "draft" until an invoice bills it, then "invoiced": it can't be
 * edited or deleted until that invoice is deleted.
 */
import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import {
    type CashMemoDto,
    type CashMemoFormDefaultsDto,
    type CashMemoParsed,
    type CashMemoStatus,
    type CashMemoSummaryDto,
    type CashMemoTripDto,
    memoOnInvoiceMessage,
} from "@stuttgart/shared/schemas/cash-memos";
import { Prisma } from "../../generated/prisma/client.js";
import { PrismaService } from "../../infra/prisma/prisma.service.js";
import { audit, type Tx } from "../audit/audit.js";
import type { AuthUser } from "../auth/index.js";

const FULL = {
    vehicle: { select: { name: true } },
    client: { select: { name: true } },
    trips: {
        include: {
            chart: { select: { id: true, serialNo: true } },
            series: { select: { id: true, serialNo: true } },
            client: { select: { name: true } },
        },
    },
    invoice: { select: { id: true, clientId: true, taxInvoiceNo: true } },
} satisfies Prisma.CashMemoInclude;

type FullMemo = Prisma.CashMemoGetPayload<{ include: typeof FULL }>;

@Injectable()
export class CashMemosService {
    constructor(private readonly prisma: PrismaService) {}

    /** `clientId` and `status` narrow the list (the invoice form asks for a client's draft memos). */
    async list(companyId: string, filter: { clientId?: string; status?: CashMemoStatus } = {}): Promise<CashMemoSummaryDto[]> {
        const rows = await this.prisma.cashMemo.findMany({
            where: {
                companyId,
                entityStatus: true,
                ...(filter.clientId ? { clientId: filter.clientId } : {}),
                ...(filter.status === "draft" ? { invoice: { is: null } } : {}),
                ...(filter.status === "invoiced" ? { invoice: { isNot: null } } : {}),
            },
            include: {
                vehicle: { select: { name: true } },
                client: { select: { name: true } },
                _count: { select: { trips: true } },
                invoice: { select: { id: true, clientId: true, taxInvoiceNo: true } },
            },
            orderBy: [{ date: "desc" }, { billNo: "desc" }],
        });
        return rows.map((row) => ({
            id: row.id,
            billNo: row.billNo,
            date: row.date.toISOString(),
            vehicleId: row.vehicleId,
            vehicleName: row.vehicle.name,
            clientId: row.clientId,
            clientName: row.client.name,
            tripCount: row._count.trips,
            status: row.invoice ? "invoiced" : "draft",
            invoice: row.invoice,
        }));
    }

    async get(companyId: string, id: string): Promise<CashMemoDto> {
        return toDto(await this.findOrThrow(this.prisma, companyId, id));
    }

    async formDefaults(companyId: string): Promise<CashMemoFormDefaultsDto> {
        return { nextBillNo: await this.nextBillNo(this.prisma, companyId) };
    }

    create(companyId: string, user: AuthUser, input: CashMemoParsed): Promise<CashMemoDto> {
        return this.withBillNoCheck(companyId, input.billNo, async (tx) => {
            const refs = await this.resolveRefs(tx, companyId, input);
            const memo = await tx.cashMemo.create({
                data: { companyId, ...memoFields(input), createdById: user.uid },
            });
            await this.assignTrips(tx, companyId, memo.id, input);
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "create",
                description: `Cash memo created: ${formatSequence(input.billNo)} (${refs.clientName}, ${input.tripIds.length} trips)`,
                entityId: memo.id,
            });
            return toDto(await this.findOrThrow(tx, companyId, memo.id));
        });
    }

    update(companyId: string, user: AuthUser, id: string, input: CashMemoParsed): Promise<CashMemoDto> {
        return this.withBillNoCheck(companyId, input.billNo, async (tx) => {
            const before = await this.findOrThrow(tx, companyId, id);
            assertDraft(before, "edited");
            const refs = await this.resolveRefs(tx, companyId, input);
            await tx.cashMemo.update({ where: { id }, data: { ...memoFields(input), updatedById: user.uid } });
            await tx.runningChartTrip.updateMany({ where: { cashMemoId: id }, data: { cashMemoId: null } });
            await this.assignTrips(tx, companyId, id, input);
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "update",
                description: `Cash memo updated: ${formatSequence(input.billNo)} (${refs.clientName}, ${input.tripIds.length} trips)`,
                entityId: id,
            });
            return toDto(await this.findOrThrow(tx, companyId, id));
        });
    }

    remove(companyId: string, user: AuthUser, id: string): Promise<{ id: string }> {
        return this.prisma.$transaction(async (tx) => {
            const memo = await this.findOrThrow(tx, companyId, id);
            assertDraft(memo, "deleted");
            await tx.runningChartTrip.updateMany({ where: { cashMemoId: id }, data: { cashMemoId: null } });
            await tx.cashMemo.update({ where: { id }, data: { entityStatus: false, updatedById: user.uid } });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "delete",
                description: `Cash memo deleted: ${formatSequence(memo.billNo)} (${memo.client.name})`,
                entityId: id,
            });
            return { id };
        });
    }

    // ── helpers ──────────────────────────────────────────────────────────

    /**
     * Puts the chosen trips on the memo. Only draft trips of this company's
     * live trip records for the memo's vehicle qualify; anything else (on
     * another memo, another vehicle, a deleted record) makes the whole save fail.
     */
    private async assignTrips(tx: Tx, companyId: string, memoId: string, input: CashMemoParsed) {
        const { count } = await tx.runningChartTrip.updateMany({
            where: {
                id: { in: input.tripIds },
                cashMemoId: null,
                vehicleId: input.vehicleId,
                OR: [{ chart: { companyId, entityStatus: true } }, { series: { companyId, entityStatus: true } }],
            },
            data: { cashMemoId: memoId },
        });
        if (count !== input.tripIds.length) {
            throw new ConflictException(
                "A trip is already on another cash memo, or isn't on a trip record for this vehicle. Reload and pick again.",
            );
        }
    }

    private async resolveRefs(tx: Tx, companyId: string, input: CashMemoParsed) {
        const vehicle = await tx.vehicle.findFirst({ where: { id: input.vehicleId, companyId, entityStatus: true } });
        if (!vehicle) throw new BadRequestException("Vehicle not found.");
        const client = await tx.client.findFirst({ where: { id: input.clientId, companyId, entityStatus: true } });
        if (!client) throw new BadRequestException("Client not found.");
        return { vehicleName: vehicle.name, clientName: client.name };
    }

    private async nextBillNo(db: Tx | PrismaService, companyId: string) {
        const { _max } = await db.cashMemo.aggregate({
            where: { companyId, entityStatus: true },
            _max: { billNo: true },
        });
        return (_max.billNo ?? 0) + 1;
    }

    /** Always look memos up by company as well as ID, so another company's ID can't be used. */
    private async findOrThrow(db: Tx | PrismaService, companyId: string, id: string): Promise<FullMemo> {
        const memo = await db.cashMemo.findFirst({ where: { id, companyId, entityStatus: true }, include: FULL });
        if (!memo) throw new NotFoundException("Cash memo not found");
        return memo;
    }

    /** The partial unique index allows one live memo per bill no per company. */
    private async withBillNoCheck<T>(companyId: string, billNo: number, work: (tx: Tx) => Promise<T>): Promise<T> {
        try {
            return await this.prisma.$transaction(work);
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
                const next = await this.nextBillNo(this.prisma, companyId);
                throw new ConflictException(
                    `Memo no ${formatSequence(billNo)} is already used by another cash memo. The next free memo no is ${formatSequence(next)}.`,
                );
            }
            throw error;
        }
    }
}

/** An invoiced memo is locked until its invoice is deleted. */
function assertDraft(memo: FullMemo, action: string) {
    if (memo.invoice) {
        throw new BadRequestException(
            `Cash memo ${formatSequence(memo.billNo)} can't be ${action}. ${memoOnInvoiceMessage(memo.invoice.taxInvoiceNo)}`,
        );
    }
}

function memoFields(input: CashMemoParsed) {
    return { billNo: input.billNo, date: input.date, vehicleId: input.vehicleId, clientId: input.clientId };
}

/** The trip record a trip is on; the database allows exactly one. */
function sourceOf(trip: FullMemo["trips"][number]): CashMemoTripDto["source"] {
    if (trip.chart) return { kind: "chart", ...trip.chart };
    if (trip.series) return { kind: "series", ...trip.series };
    throw new Error(`Trip ${trip.id} isn't on a trip record.`);
}

function toDto(memo: FullMemo): CashMemoDto {
    const trips = memo.trips
        .map((trip) => ({ ...trip, source: sourceOf(trip) }))
        .sort(
            (a, b) =>
                a.source.kind.localeCompare(b.source.kind) || a.source.serialNo - b.source.serialNo || a.tripNo - b.tripNo,
        );
    return {
        id: memo.id,
        status: memo.invoice ? "invoiced" : "draft",
        invoice: memo.invoice,
        billNo: memo.billNo,
        date: memo.date.toISOString(),
        vehicleId: memo.vehicleId,
        vehicleName: memo.vehicle.name,
        clientId: memo.clientId,
        clientName: memo.client.name,
        trips: trips.map((t) => ({
            id: t.id,
            source: t.source,
            tripNo: t.tripNo,
            date: t.date.toISOString(),
            company: t.client?.name ?? t.company,
            start: t.start,
            end: t.end,
            weightTons: t.weightTons === null ? null : Number(t.weightTons),
            billNo: t.billNo,
            crnNo: t.crnNo,
        })),
        createdAt: memo.createdAt.toISOString(),
    };
}
