import { Injectable } from "@nestjs/common";
import { chartStatus, type TripRecordKind } from "@stuttgart/shared/running-charts/status";
import type { AssignableTripRecordDto } from "@stuttgart/shared/schemas/running-charts";
import { PrismaService } from "../../infra/prisma/prisma.service.js";
import { TRIP_INCLUDE, type TripRow, tripDto } from "./trips.js";

@Injectable()
export class TripsService {
    constructor(private readonly prisma: PrismaService) {}

    /**
     * Live running charts and trip series holding trips of this vehicle that a
     * cash memo can take: draft trips, plus (with `cashMemoId`) the trips
     * already on that memo. Oldest first.
     */
    async assignable(companyId: string, vehicleId: string, cashMemoId?: string): Promise<AssignableTripRecordDto[]> {
        const some = { vehicleId, ...(cashMemoId ? { OR: [{ cashMemoId: null }, { cashMemoId }] } : { cashMemoId: null }) };
        const where = { companyId, entityStatus: true, trips: { some } };
        const include = { trips: { orderBy: { tripNo: "asc" as const }, include: TRIP_INCLUDE } };
        const [charts, series] = await Promise.all([
            this.prisma.runningChart.findMany({ where, include }),
            this.prisma.tripSeries.findMany({ where, include }),
        ]);
        const record = (kind: TripRecordKind, date: Date, row: { id: string; serialNo: number; trips: TripRow[] }) => ({
            kind,
            id: row.id,
            serialNo: row.serialNo,
            date: date.toISOString(),
            status: chartStatus(row.trips),
            trips: row.trips
                .filter((t) => t.vehicleId === vehicleId && (!t.cashMemoId || t.cashMemoId === cashMemoId))
                .map(tripDto),
        });
        return [
            ...charts.map((row) => record("chart", row.startDate, row)),
            ...series.map((row) => record("series", row.date, row)),
        ].sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind) || a.serialNo - b.serialNo);
    }
}
