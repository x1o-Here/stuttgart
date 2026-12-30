import type { INestApplication } from "@nestjs/common";
import type { PrismaService } from "../../src/infra/prisma/prisma.service.js";
import { as, CO, createApp, ids, OTHER_CO, seed } from "./helpers.js";

/**
 * Trip series: trips recorded without a running chart. Each names its own
 * vehicle and client, nothing goes to the ledger, and cash memos take them
 * alongside running-chart trips.
 */
describe("trip series", () => {
    let app: INestApplication;
    let db: PrismaService;
    const series = `/companies/${CO}/trip-series`;
    const charts = `/companies/${CO}/running-charts`;
    const memos = `/companies/${CO}/cash-memos`;
    const VEHICLE_2 = "veh-2";
    let clientId: string;
    let driverId: string;

    const trip = (over: object = {}) => ({
        date: "2026-11-01",
        vehicleId: ids.vehicle,
        clientId,
        start: "Colombo",
        end: "Kandy",
        ...over,
    });
    const body = (over: object = {}) => ({ serialNo: 1, date: "2026-11-01", trips: [trip()], ...over });
    const create = async (over: object = {}) => {
        const res = await as(app, ids.general).post(series, body(over));
        expect(res.status).toBe(201);
        return res.body;
    };
    const memo = (tripIds: string[], over: object = {}) => ({
        billNo: 1,
        date: "2026-11-05",
        vehicleId: ids.vehicle,
        clientId,
        tripIds,
        ...over,
    });

    beforeAll(async () => ({ app, db } = await createApp()));
    afterAll(async () => app.close());
    beforeEach(async () => {
        await seed(db);
        const api = as(app, ids.general);
        clientId = (await api.post(`/companies/${CO}/clients`, { name: "Client One", address: "Kandy", vatNo: "V1", contactNo: "077" }))
            .body.id;
        driverId = (await api.post(`/companies/${CO}/employees`, { employeeNo: "E1", name: "Nimal", role: "Driver" })).body.id;
        await db.vehicle.create({ data: { id: VEHICLE_2, companyId: CO, name: "WP-5678" } });
    });

    it("saves trips of several vehicles and posts nothing to the ledger", async () => {
        const api = as(app, ids.general);
        const saved = await create({
            trips: [
                trip({ driverId, startMeter: 100, endMeter: 160, weightTons: 12.5, billNo: "B1", crnNo: "C1" }),
                trip({ vehicleId: VEHICLE_2, company: "typed text is replaced" }),
            ],
        });
        expect(saved).toMatchObject({ serialNo: 1, status: "draft" });
        expect(saved.trips).toEqual([
            expect.objectContaining({ tripNo: 1, vehicleName: "WP-1234", driverName: "Nimal", company: "Client One", startMeter: 100 }),
            expect.objectContaining({ tripNo: 2, vehicleName: "WP-5678", driverName: null, company: "Client One", startMeter: null, endMeter: null }),
        ]);
        expect(await db.transaction.count()).toBe(0);

        const list = await api.get(series);
        expect(list.body).toEqual([
            expect.objectContaining({ tripCount: 2, vehicleNames: ["WP-1234", "WP-5678"], driverNames: ["Nimal"], totalDistance: 60 }),
        ]);
        expect((await api.get(`${series}?vehicleId=${VEHICLE_2}`)).body).toEqual([
            expect.objectContaining({ tripCount: 1, driverNames: [], totalDistance: null, vehicleNames: ["WP-1234", "WP-5678"] }),
        ]);
        expect((await api.get(`${series}?vehicleId=none`)).body).toEqual([]);

        // A renamed client shows its new name.
        await db.client.update({ where: { id: clientId }, data: { name: "Client Renamed" } });
        expect((await api.get(`${series}/${saved.id}`)).body.trips[0].company).toBe("Client Renamed");
    });

    it("checks what a trip needs", async () => {
        const api = as(app, ids.general);
        const status = async (over: object) => (await api.post(series, body({ trips: [trip(over)] }))).status;
        expect(await status({ clientId: "" })).toBe(400);
        expect(await status({ clientId: undefined })).toBe(400);
        expect(await status({ vehicleId: "" })).toBe(400);
        expect(await status({ startMeter: 100 })).toBe(400);
        expect(await status({ endMeter: 100 })).toBe(400);
        expect(await status({ startMeter: 100, endMeter: 90 })).toBe(400);
        expect((await api.post(series, body({ trips: [] }))).status).toBe(400);
        expect(await db.tripSeries.count()).toBe(0);
    });

    it("refuses another company's client, vehicle, driver and records", async () => {
        const api = as(app, ids.general);
        await db.client.create({ data: { id: "cl-other", companyId: OTHER_CO, name: "Theirs" } });
        await db.vehicle.create({ data: { id: "veh-other", companyId: OTHER_CO, name: "XX-1" } });
        await db.employee.create({ data: { id: "emp-other", companyId: OTHER_CO, employeeNo: "E9", name: "Theirs", role: "Driver" } });
        for (const over of [{ clientId: "cl-other" }, { vehicleId: "veh-other" }, { driverId: "emp-other" }]) {
            expect((await api.post(series, body({ trips: [trip(over)] }))).status).toBe(400);
        }
        expect(await db.tripSeries.count()).toBe(0);

        const { id } = await create();
        expect((await as(app, ids.outsider).get(`${series}/${id}`)).status).toBe(403);
        expect((await as(app, ids.outsider).get(`/companies/${OTHER_CO}/trip-series/${id}`)).status).toBe(404);
        expect((await as(app, ids.outsider).get(`/companies/${CO}/trips/assignable?vehicleId=${ids.vehicle}`)).status).toBe(403);
    });

    it("has its own numbers, separate from running charts", async () => {
        const api = as(app, ids.general);
        const chart = await api.post(charts, {
            serialNo: 1,
            startDate: "2026-11-01",
            vehicleId: ids.vehicle,
            driverId,
            trips: [{ date: "2026-11-01", start: "A", end: "B", startMeter: 0, endMeter: 10 }],
        });
        expect(chart.status).toBe(201);
        expect((await api.get(`${series}/form-defaults`)).body).toEqual({ nextSerialNo: 1 });
        const { id } = await create();
        const dup = await api.post(series, body());
        expect(dup.status).toBe(409);
        expect(dup.body.message).toMatch(/0001.*trip series.*0002/);
        expect((await api.get(`${charts}/form-defaults`)).body.nextSerialNo).toBe(2);

        // A deleted series frees its number.
        expect((await api.post(`${series}/${id}/delete`)).status).toBe(201);
        expect((await api.get(`${series}/${id}`)).status).toBe(404);
        await create();
    });

    it("keeps trip IDs on edit, and keeps a vehicle that was deleted since", async () => {
        const api = as(app, ids.general);
        const saved = await create({ trips: [trip(), trip({ vehicleId: VEHICLE_2 })] });
        const [first, second] = saved.trips;
        await db.vehicle.update({ where: { id: VEHICLE_2 }, data: { entityStatus: false } });

        const edited = await api.patch(
            `${series}/${saved.id}`,
            body({ trips: [trip({ id: second.id, vehicleId: VEHICLE_2, end: "Galle" }), trip({ id: first.id }), trip()] }),
        );
        expect(edited.status).toBe(200);
        expect(edited.body.trips.map((t: { id: string }) => t.id).slice(0, 2)).toEqual([second.id, first.id]);
        expect(edited.body.trips[0]).toMatchObject({ tripNo: 1, end: "Galle" });
        // But a new trip can't use it, and a trip of another record is refused.
        expect((await api.patch(`${series}/${saved.id}`, body({ trips: [trip({ vehicleId: VEHICLE_2 })] }))).status).toBe(400);
        const other = await create({ serialNo: 2 });
        expect((await api.patch(`${series}/${saved.id}`, body({ trips: [trip({ id: other.trips[0].id })] }))).status).toBe(400);
    });

    it("bills trips of a chart and a series on one memo, for the memo's vehicle only", async () => {
        const api = as(app, ids.general);
        const chart = await api.post(charts, {
            serialNo: 7,
            startDate: "2026-11-02",
            vehicleId: ids.vehicle,
            driverId,
            trips: [{ date: "2026-11-02", clientId, start: "A", end: "B", startMeter: 0, endMeter: 10 }],
        });
        expect(chart.body.trips[0]).toMatchObject({ clientId, company: "Client One", vehicleName: "WP-1234" });
        const saved = await create({ trips: [trip(), trip({ vehicleId: VEHICLE_2 })] });
        const [mine, others] = saved.trips;

        const free = await api.get(`/companies/${CO}/trips/assignable?vehicleId=${ids.vehicle}`);
        expect(free.body).toEqual([
            expect.objectContaining({ kind: "series", serialNo: 1, trips: [expect.objectContaining({ id: mine.id })] }),
            expect.objectContaining({ kind: "chart", serialNo: 7 }),
        ]);

        expect((await api.post(memos, memo([others.id]))).status).toBe(409);
        const made = await api.post(memos, memo([mine.id, chart.body.trips[0].id]));
        expect(made.status).toBe(201);
        expect(made.body.trips.map((t: { source: object }) => t.source)).toEqual([
            { kind: "chart", id: chart.body.id, serialNo: 7 },
            { kind: "series", id: saved.id, serialNo: 1 },
        ]);
        expect((await api.get(`${series}/${saved.id}`)).body.status).toBe("partial");

        // While on the memo, the trip can't move to another vehicle or go away.
        const patch = (path: string, trips: object[], over = {}) => api.patch(path, body({ trips, ...over }));
        const kept = trip({ id: others.id, vehicleId: VEHICLE_2 });
        for (const trips of [[trip({ id: mine.id, vehicleId: VEHICLE_2 }), kept], [kept]]) {
            const res = await patch(`${series}/${saved.id}`, trips);
            expect(res.status).toBe(400);
            expect(res.body.message).toMatch(/cash memo 0001/);
        }
        const moved = await api.patch(`${charts}/${chart.body.id}`, {
            serialNo: 7,
            startDate: "2026-11-02",
            vehicleId: VEHICLE_2,
            driverId,
            trips: [{ id: chart.body.trips[0].id, date: "2026-11-02", start: "A", end: "B", startMeter: 0, endMeter: 10 }],
        });
        expect(moved.status).toBe(400);
        const deleted = await api.post(`${series}/${saved.id}/delete`);
        expect(deleted.status).toBe(400);
        expect(deleted.body.message).toMatch(/cash memo 0001/);

        expect((await api.post(`${memos}/${made.body.id}/delete`)).status).toBe(201);
        expect((await api.post(`${series}/${saved.id}/delete`)).status).toBe(201);
        // A deleted series' trips are no longer offered.
        const left = await api.get(`/companies/${CO}/trips/assignable?vehicleId=${ids.vehicle}`);
        expect(left.body.map((r: { kind: string }) => r.kind)).toEqual(["chart"]);
    });

    it("lets a trip belong to exactly one record", async () => {
        const { id } = await create();
        const row = { tripNo: 9, date: new Date(), vehicleId: ids.vehicle, company: "", start: "A", end: "B" };
        await expect(db.runningChartTrip.create({ data: row })).rejects.toThrow();
        await expect(db.runningChartTrip.create({ data: { ...row, seriesId: id } })).resolves.toBeTruthy();
    });
});
