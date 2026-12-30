/**
 * Trip series: trips recorded on their own, each with its own vehicle and
 * client. No fuel, no driver's cash and no ledger entries. Cash memos take
 * these trips the same way as a running chart's.
 */
import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { chartStatus } from "@stuttgart/shared/running-charts/status";
import { tripDistance } from "@stuttgart/shared/running-charts/totals";
import type {
    TripSeriesDto,
    TripSeriesFormDefaultsDto,
    TripSeriesParsed,
    TripSeriesSummaryDto,
} from "@stuttgart/shared/schemas/trip-series";
import { Prisma } from "../../generated/prisma/client.js";
import { PrismaService } from "../../infra/prisma/prisma.service.js";
import { audit, type Tx } from "../audit/audit.js";
import type { AuthUser } from "../auth/index.js";
import { type DraftRef, finishDraft } from "../trip-record-drafts/draft-ref.js";
import { assertNoneOnMemo, createTrips, resolveTrips, syncTrips, TRIP_INCLUDE, tripDto } from "../trips/trips.js";

const FULL = {
    trips: { orderBy: { tripNo: "asc" }, include: TRIP_INCLUDE },
} satisfies Prisma.TripSeriesInclude;

type FullSeries = Prisma.TripSeriesGetPayload<{ include: typeof FULL }>;

@Injectable()
export class TripSeriesService {
    constructor(private readonly prisma: PrismaService) {}

    async list(companyId: string, vehicleId?: string): Promise<TripSeriesSummaryDto[]> {
        const rows = await this.prisma.tripSeries.findMany({
            where: { companyId, entityStatus: true, ...(vehicleId ? { trips: { some: { vehicleId } } } : {}) },
            include: FULL,
            orderBy: [{ date: "desc" }, { serialNo: "desc" }],
        });
        return rows.map((row) => {
            const trips = vehicleId ? row.trips.filter((t) => t.vehicleId === vehicleId) : row.trips;
            const distances = trips.map(tripDistance).filter((km) => km !== null);
            return {
                id: row.id,
                serialNo: row.serialNo,
                date: row.date.toISOString(),
                vehicleNames: unique(row.trips.map((t) => t.vehicle.name)),
                driverNames: unique(trips.map((t) => t.driver?.name)),
                tripCount: trips.length,
                totalDistance: distances.length ? distances.reduce((sum, km) => sum + km, 0) : null,
                status: chartStatus(row.trips),
            };
        });
    }

    async get(companyId: string, id: string): Promise<TripSeriesDto> {
        return toDto(await this.findOrThrow(this.prisma, companyId, id));
    }

    async formDefaults(companyId: string): Promise<TripSeriesFormDefaultsDto> {
        return { nextSerialNo: await this.nextSerial(this.prisma, companyId) };
    }

    create(companyId: string, user: AuthUser, input: TripSeriesParsed, draft?: DraftRef): Promise<TripSeriesDto> {
        return this.withSerialCheck(companyId, input.serialNo, async (tx) => {
            if (draft) await finishDraft(tx, companyId, "series", draft);
            const trips = await resolveTrips(tx, companyId, input.trips, []);
            const series = await tx.tripSeries.create({
                data: { companyId, serialNo: input.serialNo, date: input.date, createdById: user.uid },
            });
            await createTrips(tx, { seriesId: series.id }, trips);
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "create",
                description: `Trip series created: ${formatSequence(input.serialNo)} (${count(trips.length)})`,
                entityId: series.id,
            });
            return toDto(await this.findOrThrow(tx, companyId, series.id));
        });
    }

    update(companyId: string, user: AuthUser, id: string, input: TripSeriesParsed): Promise<TripSeriesDto> {
        return this.withSerialCheck(companyId, input.serialNo, async (tx) => {
            const before = await this.findOrThrow(tx, companyId, id);
            const trips = await resolveTrips(tx, companyId, input.trips, before.trips);
            await tx.tripSeries.update({
                where: { id },
                data: { serialNo: input.serialNo, date: input.date, updatedById: user.uid },
            });
            await syncTrips(tx, { seriesId: id }, before.trips, trips);
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "update",
                description: `Trip series updated: ${formatSequence(input.serialNo)} (${count(trips.length)})`,
                entityId: id,
            });
            return toDto(await this.findOrThrow(tx, companyId, id));
        });
    }

    remove(companyId: string, user: AuthUser, id: string): Promise<{ id: string }> {
        return this.prisma.$transaction(async (tx) => {
            const series = await this.findOrThrow(tx, companyId, id);
            assertNoneOnMemo(series.trips, "trip series");
            await tx.tripSeries.update({ where: { id }, data: { entityStatus: false, updatedById: user.uid } });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "delete",
                description: `Trip series deleted: ${formatSequence(series.serialNo)} (${count(series.trips.length)})`,
                entityId: id,
            });
            return { id };
        });
    }

    // ── helpers ──────────────────────────────────────────────────────────

    private async nextSerial(db: Tx | PrismaService, companyId: string) {
        const { _max } = await db.tripSeries.aggregate({
            where: { companyId, entityStatus: true },
            _max: { serialNo: true },
        });
        return (_max.serialNo ?? 0) + 1;
    }

    /** Always look series up by company as well as ID, so another company's ID can't be used. */
    private async findOrThrow(db: Tx | PrismaService, companyId: string, id: string): Promise<FullSeries> {
        const series = await db.tripSeries.findFirst({ where: { id, companyId, entityStatus: true }, include: FULL });
        if (!series) throw new NotFoundException("Trip series not found");
        return series;
    }

    /** The partial unique index allows one live series per number per company. */
    private async withSerialCheck<T>(companyId: string, serialNo: number, work: (tx: Tx) => Promise<T>): Promise<T> {
        try {
            return await this.prisma.$transaction(work);
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
                const next = await this.nextSerial(this.prisma, companyId);
                throw new ConflictException(
                    `Serial ${formatSequence(serialNo)} is already used by another trip series. The next free serial is ${formatSequence(next)}.`,
                );
            }
            throw error;
        }
    }
}

const count = (trips: number) => `${trips} ${trips === 1 ? "trip" : "trips"}`;
const unique = (names: (string | undefined)[]) => [...new Set(names.filter((name) => name !== undefined))];

function toDto(series: FullSeries): TripSeriesDto {
    return {
        id: series.id,
        serialNo: series.serialNo,
        date: series.date.toISOString(),
        status: chartStatus(series.trips),
        trips: series.trips.map(tripDto),
        createdAt: series.createdAt.toISOString(),
    };
}
