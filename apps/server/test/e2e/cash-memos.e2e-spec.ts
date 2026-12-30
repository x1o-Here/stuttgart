import type { INestApplication } from "@nestjs/common";
import type { PrismaService } from "../../src/infra/prisma/prisma.service.js";
import { as, CO, createApp, ids, seed } from "./helpers.js";

/**
 * Cash memos group running-chart trips. A trip is on at most one memo; the
 * chart's status follows (draft → partial → complete).
 */
describe("cash memos", () => {
    let app: INestApplication;
    let db: PrismaService;
    const charts = `/companies/${CO}/running-charts`;
    const memos = `/companies/${CO}/cash-memos`;
    let clientId: string;
    let chartId: string;
    let tripIds: string[];

    const trip = (n: number) => ({
        date: "2026-11-01",
        start: `A${n}`,
        end: `B${n}`,
        startMeter: n * 100,
        endMeter: n * 100 + 50,
    });
    const memo = (over: object = {}) => ({
        billNo: 1,
        date: "2026-11-05",
        vehicleId: ids.vehicle,
        clientId,
        tripIds: [tripIds[0]],
        ...over,
    });
    const chart = async () => (await as(app, ids.general).get(`${charts}/${chartId}`)).body;

    beforeAll(async () => ({ app, db } = await createApp()));
    afterAll(async () => app.close());
    beforeEach(async () => {
        await seed(db);
        const api = as(app, ids.general);
        clientId = (await api.post(`/companies/${CO}/clients`, { name: "Client One", address: "Kandy", vatNo: "V1", contactNo: "077" }))
            .body.id;
        const driverId = (await api.post(`/companies/${CO}/employees`, { employeeNo: "E1", name: "Nimal", role: "Driver" }))
            .body.id;
        const created = await api.post(charts, {
            serialNo: 1,
            startDate: "2026-11-01",
            vehicleId: ids.vehicle,
            driverId,
            trips: [trip(1), trip(2)],
        });
        expect(created.status).toBe(201);
        chartId = created.body.id;
        tripIds = created.body.trips.map((t: { id: string }) => t.id);
    });

    it("assigns trips to a memo and moves the chart from draft to partial to complete", async () => {
        const api = as(app, ids.general);
        expect((await chart()).status).toBe("draft");

        const first = await api.post(memos, memo());
        expect(first.status).toBe(201);
        expect(first.body).toMatchObject({ billNo: 1, vehicleName: "WP-1234", clientName: "Client One" });
        expect(first.body.trips).toEqual([expect.objectContaining({ id: tripIds[0], source: { kind: "chart", id: chartId, serialNo: 1 }, tripNo: 1 })]);

        const partial = await chart();
        expect(partial.status).toBe("partial");
        expect(partial.trips[0]).toMatchObject({ status: "assigned", cashMemoId: first.body.id, cashMemoBillNo: 1 });
        expect(partial.trips[1]).toMatchObject({ status: "draft", cashMemoId: null });

        expect((await api.post(memos, memo({ billNo: 2, tripIds: [tripIds[1]] }))).status).toBe(201);
        expect((await chart()).status).toBe("complete");
        const list = await api.get(`${charts}?vehicleId=${ids.vehicle}`);
        expect(list.body[0].status).toBe("complete");
    });

    it("keeps a trip on only one memo", async () => {
        const api = as(app, ids.general);
        expect((await api.post(memos, memo())).status).toBe(201);
        const again = await api.post(memos, memo({ billNo: 2 }));
        expect(again.status).toBe(409);
        expect(await db.cashMemo.count({ where: { entityStatus: true } })).toBe(1);

        // Duplicates in one memo are rejected too.
        expect((await api.post(memos, memo({ billNo: 3, tripIds: [tripIds[1], tripIds[1]] }))).status).toBe(400);
    });

    it("rejects trips from another vehicle's chart", async () => {
        const other = await db.vehicle.create({ data: { companyId: CO, name: "WP-9999" } });
        const res = await as(app, ids.general).post(memos, memo({ vehicleId: other.id }));
        expect(res.status).toBe(409);
        expect(await db.cashMemo.count()).toBe(0);
    });

    it("lists assignable charts and trips, including the memo's own when editing", async () => {
        const api = as(app, ids.general);
        const { id } = (await api.post(memos, memo())).body;

        const fresh = await api.get(`/companies/${CO}/trips/assignable?vehicleId=${ids.vehicle}`);
        expect(fresh.body).toHaveLength(1);
        expect(fresh.body[0]).toMatchObject({ serialNo: 1, status: "partial" });
        expect(fresh.body[0].trips.map((t: { id: string }) => t.id)).toEqual([tripIds[1]]);

        const editing = await api.get(`/companies/${CO}/trips/assignable?vehicleId=${ids.vehicle}&cashMemoId=${id}`);
        expect(editing.body[0].trips.map((t: { id: string }) => t.id)).toEqual(tripIds);

        // Once every trip is on a memo the chart is no longer offered.
        await api.post(memos, memo({ billNo: 2, tripIds: [tripIds[1]] }));
        expect((await api.get(`/companies/${CO}/trips/assignable?vehicleId=${ids.vehicle}`)).body).toEqual([]);
    });

    it("updates a memo's trips and releases them on delete", async () => {
        const api = as(app, ids.general);
        const { id } = (await api.post(memos, memo())).body;

        const moved = await api.patch(`${memos}/${id}`, memo({ tripIds: [tripIds[1]] }));
        expect(moved.status).toBe(200);
        const after = await chart();
        expect(after.trips.map((t: { status: string }) => t.status)).toEqual(["draft", "assigned"]);

        expect((await api.post(`${memos}/${id}/delete`)).status).toBe(201);
        expect((await chart()).status).toBe("draft");
        expect((await api.get(`${memos}/${id}`)).status).toBe(404);
        expect((await api.get(memos)).body).toEqual([]);
    });

    it("rejects a bill no already in use and suggests the next one", async () => {
        const api = as(app, ids.general);
        expect((await api.post(memos, memo())).status).toBe(201);
        const dup = await api.post(memos, memo({ tripIds: [tripIds[1]] }));
        expect(dup.status).toBe(409);
        expect(dup.body.message).toMatch(/0001.*0002/);
        expect((await api.get(`${memos}/form-defaults`)).body).toEqual({ nextBillNo: 2 });
        // The failed save left the trip free.
        expect((await chart()).trips[1].status).toBe("draft");
    });

    it("keeps trip IDs when a chart is edited and protects trips on a memo", async () => {
        const api = as(app, ids.general);
        const before = await chart();
        await api.post(memos, memo());
        const body = (trips: object[]) => ({
            serialNo: 1,
            startDate: "2026-11-01",
            vehicleId: ids.vehicle,
            driverId: before.driverId,
            trips,
        });

        // Edit both trips (and add one): IDs are kept, the memo still points at trip 1.
        const edited = await api.patch(
            `${charts}/${chartId}`,
            body([
                { ...trip(1), id: tripIds[0], company: "ACME" },
                { ...trip(2), id: tripIds[1] },
                trip(3),
            ]),
        );
        expect(edited.status).toBe(200);
        expect(edited.body.trips.slice(0, 2).map((t: { id: string }) => t.id)).toEqual(tripIds);
        expect(edited.body.trips[0]).toMatchObject({ company: "ACME", status: "assigned" });
        expect(edited.body.status).toBe("partial");

        // Reordering works without clashing trip numbers.
        const reordered = await api.patch(
            `${charts}/${chartId}`,
            body([{ ...trip(2), id: tripIds[1] }, { ...trip(1), id: tripIds[0] }]),
        );
        expect(reordered.status).toBe(200);
        expect(reordered.body.trips.map((t: { id: string; tripNo: number }) => [t.id, t.tripNo])).toEqual([
            [tripIds[1], 1],
            [tripIds[0], 2],
        ]);

        // Removing the trip that's on the memo, or deleting the chart, is refused.
        const removed = await api.patch(`${charts}/${chartId}`, body([{ ...trip(2), id: tripIds[1] }]));
        expect(removed.status).toBe(400);
        expect(removed.body.message).toMatch(/cash memo 0001/);
        const deleted = await api.post(`${charts}/${chartId}/delete`);
        expect(deleted.status).toBe(400);
        expect(deleted.body.message).toMatch(/cash memo 0001/);
    });

    describe("on invoices", () => {
        const invoiceBody = (cashMemoIds: string[], no = "INV-0001") => ({
            taxInvoiceNo: no,
            date: "2026-11-06",
            delivery: { date: "2026-11-06", address: "", reference: "" },
            client: { id: clientId, name: "Client One" },
            template: { columns: [] },
            lineItems: [{ date: "2026-11-01", vehicleNo: "WP-1234", description: "A1 → B1", rate: 100, amount: 100, customValues: {} }],
            totalAmount: 100,
            vatAmount: 18,
            totalIncludingVat: 118,
            cashMemoIds,
        });
        const invoices = () => `/companies/${CO}/clients/${clientId}/invoices`;

        it("bills a draft memo once, locks it, and frees it when the invoice is deleted", async () => {
            const api = as(app, ids.general);
            const memoId = (await api.post(memos, memo())).body.id;
            const draft = await api.get(`${memos}?clientId=${clientId}&status=draft`);
            expect(draft.body.map((m: { id: string }) => m.id)).toEqual([memoId]);

            const inv = await api.post(invoices(), invoiceBody([memoId]));
            expect(inv.status).toBe(201);
            const billed = (await api.get(`${memos}/${memoId}`)).body;
            expect(billed).toMatchObject({ status: "invoiced", invoice: { id: inv.body.id, taxInvoiceNo: "INV-0001" } });
            expect((await api.get(`${memos}?clientId=${clientId}&status=draft`)).body).toEqual([]);

            // One invoice per memo; the memo is locked while invoiced.
            expect((await api.post(invoices(), invoiceBody([memoId], "INV-0002"))).status).toBe(409);
            expect((await api.patch(`${memos}/${memoId}`, memo())).status).toBe(400);
            expect((await api.post(`${memos}/${memoId}/delete`)).status).toBe(400);
            // Editing the invoice keeps its own memo.
            expect((await api.put(`${invoices()}/${inv.body.id}`, invoiceBody([memoId]))).status).toBe(200);

            expect((await api.delete(`${invoices()}/${inv.body.id}`)).status).toBe(200);
            expect((await api.get(`${memos}/${memoId}`)).body).toMatchObject({ status: "draft", invoice: null });
            expect((await api.post(`${memos}/${memoId}/delete`)).status).toBe(201);
        });

        it("bills several memos on one invoice, and drops a memo back to draft on edit", async () => {
            const api = as(app, ids.general);
            const first = (await api.post(memos, memo())).body.id;
            const second = (await api.post(memos, memo({ billNo: 2, tripIds: [tripIds[1]] }))).body.id;

            const inv = await api.post(invoices(), invoiceBody([first, second]));
            expect(inv.status).toBe(201);
            for (const id of [first, second]) {
                expect((await api.get(`${memos}/${id}`)).body).toMatchObject({ status: "invoiced", invoice: { id: inv.body.id } });
            }
            const read = await api.get(`/companies/${CO}/docs/clients/${clientId}/invoices/${inv.body.id}`);
            expect(read.body.doc.data.cashMemos).toEqual([
                { id: first, billNo: 1 },
                { id: second, billNo: 2 },
            ]);

            expect((await api.put(`${invoices()}/${inv.body.id}`, invoiceBody([second]))).status).toBe(200);
            expect((await api.get(`${memos}/${first}`)).body).toMatchObject({ status: "draft", invoice: null });
            expect((await api.get(`${memos}/${second}`)).body).toMatchObject({ status: "invoiced" });

            expect((await api.delete(`${invoices()}/${inv.body.id}`)).status).toBe(200);
            expect((await api.get(`${memos}/${second}`)).body).toMatchObject({ status: "draft", invoice: null });
        });

        it("only takes a memo of the same client", async () => {
            const api = as(app, ids.general);
            const memoId = (await api.post(memos, memo())).body.id;
            const other = (await api.post(`/companies/${CO}/clients`, { name: "Client Two", address: "Kandy", vatNo: "V1", contactNo: "077" }))
                .body.id;
            const res = await api.post(`/companies/${CO}/clients/${other}/invoices`, {
                ...invoiceBody([memoId]),
                client: { id: other, name: "Client Two" },
            });
            expect(res.status).toBe(400);
            expect(res.body.message).toMatch(/another client/);
        });

        it("still allows invoices without a memo", async () => {
            expect((await as(app, ids.general).post(invoices(), invoiceBody([]))).status).toBe(201);
        });
    });
});
