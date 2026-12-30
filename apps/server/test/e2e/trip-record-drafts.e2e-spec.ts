import type { INestApplication } from "@nestjs/common";
import type { PrismaService } from "../../src/infra/prisma/prisma.service.js";
import { as, CO, createApp, ids, OTHER_CO, seed } from "./helpers.js";

/** Unfinished running charts and trip series: saved as typed, finished once. */
describe("trip record drafts", () => {
    let app: INestApplication;
    let db: PrismaService;
    const drafts = `/companies/${CO}/trip-record-drafts`;
    let clientId: string;
    let driverId: string;

    const chartInput = () => ({
        serialNo: 1,
        startDate: "2026-11-01",
        vehicleId: ids.vehicle,
        driverId,
        trips: [{ date: "2026-11-01", start: "A", end: "B", startMeter: 0, endMeter: 10 }],
        advances: [{ date: "2026-11-01", amount: 100 }],
        expenses: [{ date: "2026-11-01", description: "Bata", amount: 100, isBata: true }],
    });
    const seriesInput = () => ({
        serialNo: 1,
        date: "2026-11-01",
        trips: [{ date: "2026-11-01", vehicleId: ids.vehicle, clientId, start: "A", end: "B" }],
    });
    const save = async (body: object) => {
        const res = await as(app, ids.general).post(drafts, body);
        expect(res.status).toBe(201);
        return res.body;
    };

    beforeAll(async () => ({ app, db } = await createApp()));
    afterAll(async () => app.close());
    beforeEach(async () => {
        await seed(db);
        const api = as(app, ids.general);
        clientId = (await api.post(`/companies/${CO}/clients`, { name: "Client One", address: "Kandy", vatNo: "V1", contactNo: "077" })).body.id;
        driverId = (await api.post(`/companies/${CO}/employees`, { employeeNo: "E1", name: "Nimal", role: "Driver" })).body.id;
    });

    it("keeps an unfinished chart as typed, with no number, ledger entry or trip to bill", async () => {
        const api = as(app, ids.general);
        const data = { vehicleId: ids.vehicle, driverId, trips: [{ start: "Colombo", startMeter: "12x" }], step: 1, reached: 2 };
        const draft = await save({ kind: "chart", data });
        const got = await api.get(`${drafts}/${draft.id}`);
        expect(got.body).toMatchObject({ kind: "chart", version: 1, data: { ...data, trips: [{ start: "Colombo", startMeter: "12x", end: "" }] } });

        expect((await api.get(drafts)).body).toEqual([
            expect.objectContaining({ kind: "chart", serialNo: null, vehicleNames: ["WP-1234"], driverNames: ["Nimal"], tripCount: 1, updatedByName: "General" }),
        ]);
        expect((await api.get(`${drafts}?vehicleId=${ids.vehicle}`)).body).toHaveLength(1);
        expect((await api.get(`${drafts}?vehicleId=none`)).body).toEqual([]);

        expect(await db.transaction.count()).toBe(0);
        expect((await api.get(`/companies/${CO}/running-charts`)).body).toEqual([]);
        expect((await api.get(`/companies/${CO}/running-charts/form-defaults`)).body.nextSerialNo).toBe(1);
        expect((await api.get(`/companies/${CO}/trips/assignable?vehicleId=${ids.vehicle}`)).body).toEqual([]);
    });

    it("saves an empty draft, and refuses one of the wrong shape", async () => {
        await save({ kind: "series", data: {} });
        const api = as(app, ids.general);
        expect((await api.post(drafts, { kind: "other", data: {} })).status).toBe(400);
        expect((await api.post(drafts, { kind: "chart", data: { trips: "x" } })).status).toBe(400);
        expect((await api.post(drafts, { kind: "chart", data: { driverId: "x".repeat(501) } })).status).toBe(400);
    });

    it("doesn't let one person overwrite another's changes", async () => {
        const draft = await save({ kind: "series", data: {} });
        const body = (serialNo: string) => ({ kind: "series", version: draft.version, data: { serialNo } });
        const first = await as(app, ids.manager).patch(`${drafts}/${draft.id}`, body("7"));
        expect(first.body).toMatchObject({ version: 2, data: { serialNo: "7" } });
        expect((await as(app, ids.general).patch(`${drafts}/${draft.id}`, body("8"))).status).toBe(409);
        expect((await as(app, ids.general).get(`${drafts}/${draft.id}`)).body.data.serialNo).toBe("7");
    });

    it.each(["chart", "series"] as const)("turns a %s draft into one record", async (kind) => {
        const api = as(app, ids.general);
        const [path, input] = kind === "chart" ? ["running-charts", chartInput()] : ["trip-series", seriesInput()];
        const url = `/companies/${CO}/${path}`;
        const draft = await save({ kind, data: {} });
        const finish = `${url}?draftId=${draft.id}&draftVersion=${draft.version}`;

        // A save that fails leaves the draft in place.
        expect((await api.post(finish, { ...input, trips: [{ ...input.trips[0], clientId: "nobody" }] })).status).toBe(400);
        expect(await db.tripRecordDraft.count()).toBe(1);

        expect((await api.post(finish, input)).status).toBe(201);
        expect(await db.tripRecordDraft.count()).toBe(0);
        const entries = await db.transaction.count();

        // Finishing it again (a second tab, another person) creates nothing.
        expect((await api.post(finish, { ...input, serialNo: 2 })).status).toBe(409);
        expect((await api.get(url)).body).toHaveLength(1);
        expect(await db.transaction.count()).toBe(entries);
    });

    it("doesn't finish a draft that changed since it was opened, or one of the other kind", async () => {
        const api = as(app, ids.general);
        const draft = await save({ kind: "series", data: {} });
        await api.patch(`${drafts}/${draft.id}`, { kind: "series", version: 1, data: { serialNo: "4" } });
        const query = (version: number) => `?draftId=${draft.id}&draftVersion=${version}`;
        expect((await api.post(`/companies/${CO}/trip-series${query(1)}`, seriesInput())).status).toBe(409);
        expect((await api.post(`/companies/${CO}/running-charts${query(2)}`, chartInput())).status).toBe(409);
        expect(await db.tripRecordDraft.count()).toBe(1);
        expect(await db.tripSeries.count()).toBe(0);
    });

    it("can be deleted, and stays inside its company", async () => {
        const draft = await save({ kind: "chart", data: { vehicleId: "veh-other" } });
        await db.vehicle.create({ data: { id: "veh-other", companyId: OTHER_CO, name: "XX-1" } });
        // Another company's vehicle isn't named, even if a draft holds its ID.
        expect((await as(app, ids.general).get(drafts)).body[0].vehicleNames).toEqual([]);

        const out = as(app, ids.outsider);
        expect((await out.get(drafts)).status).toBe(403);
        const theirs = `/companies/${OTHER_CO}/trip-record-drafts/${draft.id}`;
        expect((await out.get(theirs)).status).toBe(404);
        expect((await out.patch(theirs, { kind: "chart", version: 1, data: {} })).status).toBe(409);
        expect((await out.post(`${theirs}/delete`)).status).toBe(404);

        const api = as(app, ids.general);
        expect((await api.post(`${drafts}/${draft.id}/delete`)).status).toBe(201);
        expect((await api.get(`${drafts}/${draft.id}`)).status).toBe(404);
        expect((await api.post(`${drafts}/${draft.id}/delete`)).status).toBe(404);
    });
});
