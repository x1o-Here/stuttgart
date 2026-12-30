/** Trips of running charts and trip series share one table; so do these helpers. */
import { BadRequestException } from "@nestjs/common";
import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { tripStatus } from "@stuttgart/shared/running-charts/status";
import type { TripDto } from "@stuttgart/shared/schemas/running-charts";
import { Prisma } from "../../generated/prisma/client.js";
import type { Tx } from "../audit/audit.js";

export const TRIP_INCLUDE = {
    vehicle: { select: { name: true } },
    driver: { select: { name: true } },
    client: { select: { name: true } },
    cashMemo: { select: { billNo: true } },
} satisfies Prisma.RunningChartTripInclude;

export type TripRow = Prisma.RunningChartTripGetPayload<{ include: typeof TRIP_INCLUDE }>;

/** A trip as it's saved, before it has a record and a number. `id` is set for one already saved. */
export type TripFields = {
    id: string | null;
    date: Date;
    vehicleId: string;
    driverId: string | null;
    clientId: string | null;
    company: string;
    start: string;
    end: string;
    weightTons: number | null;
    billNo: string;
    crnNo: string;
    startMeter: number | null;
    endMeter: number | null;
};

type Parent = { chartId: string } | { seriesId: string };

/**
 * Checks that every trip's client, vehicle and driver belong to the company
 * and still exist, and sets `company` to the client's name. A trip that's
 * already saved may keep one that has been deleted since.
 */
export async function resolveTrips(tx: Tx, companyId: string, trips: TripFields[], before: TripRow[]): Promise<TripFields[]> {
    const saved = new Map(before.map((t) => [t.id, t]));
    const live = (pick: "clientId" | "vehicleId" | "driverId") => {
        const ids = trips.filter((t) => t[pick] && (!t.id || saved.get(t.id)?.[pick] !== t[pick])).map((t) => t[pick] as string);
        return [...new Set(ids)];
    };
    const where = (ids: string[]) => ({ id: { in: ids }, companyId, entityStatus: true });
    const [clientIds, vehicleIds, driverIds] = [live("clientId"), live("vehicleId"), live("driverId")];
    const clients = await tx.client.findMany({ where: where(clientIds), select: { id: true, name: true } });
    if (clients.length !== clientIds.length) throw new BadRequestException("A trip's company isn't one of your clients.");
    if ((await tx.vehicle.count({ where: where(vehicleIds) })) !== vehicleIds.length) {
        throw new BadRequestException("A trip's vehicle wasn't found.");
    }
    if ((await tx.employee.count({ where: where(driverIds) })) !== driverIds.length) {
        throw new BadRequestException("A trip's driver wasn't found.");
    }
    const names = new Map(clients.map((c) => [c.id, c.name]));
    for (const t of before) if (t.clientId && t.client) names.set(t.clientId, t.client.name);
    return trips.map((t) => (t.clientId ? { ...t, company: names.get(t.clientId) ?? t.company } : t));
}

export async function createTrips(tx: Tx, parent: Parent, trips: TripFields[]) {
    await tx.runningChartTrip.createMany({
        data: trips.map(({ id: _id, ...t }, i) => ({ ...parent, tripNo: i + 1, ...t })),
    });
}

/**
 * Saves a record's trips without changing the IDs of the ones kept, so cash
 * memos keep pointing at them. A trip on a cash memo can't be removed or
 * moved to another vehicle, since a memo is for one vehicle.
 */
export async function syncTrips(tx: Tx, parent: Parent, before: TripRow[], trips: TripFields[]) {
    const existing = new Map(before.map((t) => [t.id, t]));
    for (const t of trips) {
        if (!t.id) continue;
        const saved = existing.get(t.id);
        if (!saved) throw new BadRequestException("A trip doesn't belong to this trip record.");
        if (saved.cashMemo && saved.vehicleId !== t.vehicleId) {
            throw new BadRequestException(
                `Trip ${saved.tripNo} is on cash memo ${formatSequence(saved.cashMemo.billNo)}. Remove it from the memo before changing the vehicle.`,
            );
        }
    }
    const kept = new Set(trips.map((t) => t.id).filter(Boolean));
    const removed = before.filter((t) => !kept.has(t.id));
    const onMemo = removed.find((t) => t.cashMemo);
    if (onMemo?.cashMemo) {
        throw new BadRequestException(
            `Trip ${onMemo.tripNo} is on cash memo ${formatSequence(onMemo.cashMemo.billNo)}. Remove it from the memo first.`,
        );
    }
    if (removed.length) {
        await tx.runningChartTrip.deleteMany({ where: { id: { in: removed.map((t) => t.id) } } });
    }
    // Renumber in two steps so (record, trip no) stays unique throughout.
    await tx.runningChartTrip.updateMany({ where: parent, data: { tripNo: { multiply: -1 } } });
    for (const [i, { id, ...trip }] of trips.entries()) {
        if (id) await tx.runningChartTrip.update({ where: { id }, data: { ...trip, tripNo: i + 1 } });
        else await tx.runningChartTrip.create({ data: { ...trip, ...parent, tripNo: i + 1 } });
    }
}

/** A record can't be deleted while one of its trips is on a cash memo. */
export function assertNoneOnMemo(trips: TripRow[], record: string) {
    const onMemo = trips.find((t) => t.cashMemo);
    if (onMemo?.cashMemo) {
        throw new BadRequestException(
            `Trip ${onMemo.tripNo} is on cash memo ${formatSequence(onMemo.cashMemo.billNo)}. Remove it from the memo before deleting this ${record}.`,
        );
    }
}

export function tripDto(t: TripRow): TripDto {
    return {
        id: t.id,
        tripNo: t.tripNo,
        date: t.date.toISOString(),
        vehicleId: t.vehicleId,
        vehicleName: t.vehicle.name,
        driverId: t.driverId,
        driverName: t.driver?.name ?? null,
        clientId: t.clientId,
        company: t.client?.name ?? t.company,
        start: t.start,
        end: t.end,
        weightTons: t.weightTons === null ? null : Number(t.weightTons),
        billNo: t.billNo,
        crnNo: t.crnNo,
        startMeter: t.startMeter,
        endMeter: t.endMeter,
        status: tripStatus(t),
        cashMemoId: t.cashMemoId,
        cashMemoBillNo: t.cashMemo?.billNo ?? null,
    };
}
