/**
 * Drafts of running charts and trip series: the form as typed, saved to finish
 * later by anyone in the company. Nothing here touches the ledger, serial
 * numbers or cash memos; creating the record does (see draft-ref.ts).
 */
import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { TRIP_RECORD_KIND_LABEL } from "@stuttgart/shared/running-charts/status";
import {
    type TripRecordDraftDto,
    type TripRecordDraftInput,
    type TripRecordDraftSummaryDto,
    type TripRecordDraftUpdate,
    tripRecordDraftInputSchema,
} from "@stuttgart/shared/schemas/trip-record-drafts";
import type { TripRecordDraft } from "../../generated/prisma/client.js";
import { PrismaService } from "../../infra/prisma/prisma.service.js";
import { audit } from "../audit/audit.js";
import type { AuthUser } from "../auth/index.js";
import { DRAFT_CHANGED } from "./draft-ref.js";

@Injectable()
export class TripRecordDraftsService {
    constructor(private readonly prisma: PrismaService) {}

    async list(companyId: string, vehicleId?: string): Promise<TripRecordDraftSummaryDto[]> {
        const rows = await this.prisma.tripRecordDraft.findMany({
            where: { companyId },
            include: { updatedBy: { select: { username: true } } },
            orderBy: { updatedAt: "desc" },
        });
        const drafts = rows
            .map((row) => ({ row, ...people(read(row)) }))
            .filter((d) => !vehicleId || d.vehicleIds.includes(vehicleId));
        // A draft only holds IDs; names come from this company's own records.
        const names = async (ids: string[], find: (where: object) => Promise<{ id: string; name: string }[]>) =>
            new Map((ids.length ? await find({ id: { in: ids }, companyId }) : []).map((r) => [r.id, r.name]));
        const select = { id: true, name: true };
        const [vehicles, drivers] = await Promise.all([
            names(unique(drafts.flatMap((d) => d.vehicleIds)), (where) => this.prisma.vehicle.findMany({ where, select })),
            names(unique(drafts.flatMap((d) => d.driverIds)), (where) => this.prisma.employee.findMany({ where, select })),
        ]);
        const known = (ids: string[], map: Map<string, string>) => ids.flatMap((id) => map.get(id) ?? []);
        return drafts.map(({ row, draft, vehicleIds, driverIds }) => ({
            kind: draft.kind,
            id: row.id,
            serialNo: Number(draft.data.serialNo) || null,
            date: (draft.kind === "chart" ? draft.data.startDate : draft.data.date) || row.createdAt.toISOString(),
            vehicleIds,
            vehicleNames: known(vehicleIds, vehicles),
            driverNames: known(driverIds, drivers),
            tripCount: draft.data.trips.length,
            updatedAt: row.updatedAt.toISOString(),
            updatedByName: row.updatedBy?.username ?? null,
        }));
    }

    async get(companyId: string, id: string): Promise<TripRecordDraftDto> {
        const row = await this.prisma.tripRecordDraft.findFirst({ where: { id, companyId } });
        if (!row) throw new NotFoundException("Draft not found");
        return toDto(row);
    }

    create(companyId: string, user: AuthUser, input: TripRecordDraftInput): Promise<TripRecordDraftDto> {
        return this.prisma.$transaction(async (tx) => {
            const row = await tx.tripRecordDraft.create({
                data: { companyId, kind: input.kind, data: input.data, createdById: user.uid, updatedById: user.uid },
            });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "create",
                description: `${TRIP_RECORD_KIND_LABEL[input.kind]} draft saved`,
                entityId: row.id,
            });
            return toDto(row);
        });
    }

    async update(companyId: string, user: AuthUser, id: string, input: TripRecordDraftUpdate): Promise<TripRecordDraftDto> {
        const { count } = await this.prisma.tripRecordDraft.updateMany({
            where: { id, companyId, kind: input.kind, version: input.version },
            data: { data: input.data, version: { increment: 1 }, updatedById: user.uid },
        });
        if (count === 0) throw new ConflictException(DRAFT_CHANGED);
        return this.get(companyId, id);
    }

    remove(companyId: string, user: AuthUser, id: string): Promise<{ id: string }> {
        return this.prisma.$transaction(async (tx) => {
            const row = await tx.tripRecordDraft.findFirst({ where: { id, companyId } });
            if (!row) throw new NotFoundException("Draft not found");
            await tx.tripRecordDraft.deleteMany({ where: { id, companyId } });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "delete",
                description: `${TRIP_RECORD_KIND_LABEL[read(row).kind]} draft deleted`,
                entityId: id,
            });
            return { id };
        });
    }
}

const unique = (ids: string[]) => [...new Set(ids.filter(Boolean))];

/** Parsed again on the way out, so a draft saved before a field existed reads it as empty. */
const read = (row: TripRecordDraft): TripRecordDraftInput =>
    tripRecordDraftInputSchema.parse({ kind: row.kind, data: row.data });

const toDto = (row: TripRecordDraft): TripRecordDraftDto => ({ id: row.id, version: row.version, ...read(row) });

/** Whose vehicle and driver: the chart's own, or each trip's in a series. */
function people(draft: TripRecordDraftInput) {
    if (draft.kind === "chart") {
        return { draft, vehicleIds: unique([draft.data.vehicleId]), driverIds: unique([draft.data.driverId]) };
    }
    return {
        draft,
        vehicleIds: unique(draft.data.trips.map((t) => t.vehicleId)),
        driverIds: unique(draft.data.trips.map((t) => t.driverId)),
    };
}
