import type { INestApplication } from "@nestjs/common";
import type { PrismaService } from "../../src/infra/prisma/prisma.service.js";
import { as, balance, brokenBalances, CO, createApp, ids, OTHER_CO, seed } from "./helpers.js";

/**
 * Running charts: advances move petty cash → vehicle account, each expense
 * moves vehicle account → Vehicle Expenses, and the leftover goes back to the
 * picked settlement account (or a shortfall is paid from it), so the vehicle
 * account nets to zero.
 */
describe("running charts", () => {
    let app: INestApplication;
    let db: PrismaService;
    const base = (co = CO) => `/companies/${co}/running-charts`;
    let driverId: string;
    let assistantId: string;
    const SETTLE = "acc-driver-float";

    const body = (over: object = {}) => ({
        serialNo: 1,
        startDate: "2026-11-01",
        vehicleId: ids.vehicle,
        driverId,
        assistantId,
        trips: [
            { date: "2026-11-01", company: "ACME", start: "Colombo", end: "Kandy", weightTons: 12.5, billNo: "B1", crnNo: "C1", startMeter: 1000, endMeter: 1120 },
            { date: "2026-11-02", company: "ACME", start: "Kandy", end: "Colombo", weightTons: 10, billNo: "B2", crnNo: "C2", startMeter: 1120, endMeter: 1240 },
        ],
        // No rupees here, so the base chart posts advances and expenses only; see the fuel tests.
        fuel: [{ date: "2026-11-01", litres: 60, meterReading: 1000 }],
        fuelLossLitres: 2,
        fuelLossAmount: 700,
        advances: [
            { date: "2026-11-01", voucherNo: "101", amount: 10000 },
            { date: "2026-11-02", voucherNo: "102", amount: 5000 },
        ],
        expenses: [
            { date: "2026-11-02", description: "Bata", amount: 4000, isBata: true },
            { date: "2026-11-02", description: "Tolls", amount: 8000 },
        ],
        settlementAccountId: SETTLE,
        ...over,
    });

    const chartEntries = () => db.transaction.findMany({ where: { companyId: CO, tags: { has: "running-chart" } } });
    const pettyCash = () => db.account.findFirstOrThrow({ where: { companyId: CO, name: "Petty Cash (Main)" } });
    const vehicleAccount = () => db.account.findFirstOrThrow({ where: { vehicleId: ids.vehicle } });
    const vehicleExpenses = () => db.account.findFirstOrThrow({ where: { companyId: CO, name: "Vehicle Expenses" } });
    const bal = async (account: Promise<{ balance: unknown }>) => Number((await account).balance);

    beforeAll(async () => ({ app, db } = await createApp()));
    afterAll(async () => app.close());
    beforeEach(async () => {
        await seed(db);
        await db.account.create({ data: { id: SETTLE, companyId: CO, name: "Driver Float", accountTypeId: ids.bankType } });
        const api = as(app, ids.general);
        driverId = (await api.post(`/companies/${CO}/employees`, { employeeNo: "E1", name: "Nimal", role: "Driver" })).body.id;
        assistantId = (await api.post(`/companies/${CO}/employees`, { employeeNo: "E2", name: "Kamal", role: "driver" })).body.id;
    });

    it("creates the chart and its accounts, and posts advances, expenses and the leftover", async () => {
        const res = await as(app, ids.general).post(base(), body());
        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({
            serialNo: 1,
            vehicleName: "WP-1234",
            driverName: "Nimal",
            assistantName: "Kamal",
            pettyCashAccountName: "Petty Cash (Main)",
            vehicleAccountName: "Vehicle (WP-1234)",
            settlementAccountId: SETTLE,
            settlementAccountName: "Driver Float",
            fuelLossLitres: 2,
        });
        expect(res.body.trips.map((t: { tripNo: number }) => t.tripNo)).toEqual([1, 2]);
        expect(res.body.expenses[0]).toMatchObject({ description: "Bata", isBata: true, toAccountName: "Vehicle Expenses" });
        expect(res.body.advances[0]).toMatchObject({ voucherNo: "101", fromAccountName: "Petty Cash (Main)" });

        expect(await bal(pettyCash())).toBe(-15000); // both advances
        expect(await balance(db, SETTLE)).toBe(3000); // the leftover, not back to petty cash
        expect(await bal(vehicleAccount())).toBe(0); // 15,000 in, 12,000 spent, 3,000 back
        expect(await bal(vehicleExpenses())).toBe(12000);
        const entries = await chartEntries();
        expect(entries).toHaveLength(5); // 2 advances, 2 expenses, 1 settlement
        expect(entries.every((e) => e.tags.includes("0001") && e.vehicleId === ids.vehicle)).toBe(true);
        expect(entries.map((e) => String(e.voucherNo)).sort((a, b) => a.localeCompare(b))).toEqual(["101", "102", "null", "null", "null"]);
        expect(await brokenBalances(db)).toEqual([]);

        const list = await as(app, ids.general).get(`${base()}?vehicleId=${ids.vehicle}`);
        expect(list.body).toEqual([
            expect.objectContaining({ serialNo: 1, tripCount: 2, totalDistance: 240, totalExpenses: 12000, driverName: "Nimal" }),
        ]);
    });

    it("pays a shortfall from the settlement account", async () => {
        const res = await as(app, ids.general).post(base(), body({ advances: [{ date: "2026-11-01", voucherNo: "", amount: 10000 }] }));
        expect(res.status).toBe(201);
        expect(await bal(pettyCash())).toBe(-10000);
        expect(await balance(db, SETTLE)).toBe(-2000);
        expect(await bal(vehicleAccount())).toBe(0);
        expect(await chartEntries()).toHaveLength(4);
    });

    it("skips zero-amount expenses", async () => {
        const res = await as(app, ids.general).post(
            base(),
            body({
                expenses: [
                    { date: "2026-11-02", description: "Driver allowance", amount: 0, isBata: true },
                    { date: "2026-11-02", description: "Tolls", amount: 500, toAccountId: ids.cash },
                ],
            }),
        );
        expect(res.status).toBe(201);
        expect(res.body.expenses[0]).toMatchObject({ description: "Driver allowance", isBata: true });
        expect(await balance(db, ids.cash)).toBe(500);
        expect(await bal(pettyCash())).toBe(-15000);
        expect(await balance(db, SETTLE)).toBe(14500);
        expect(await bal(vehicleAccount())).toBe(0);
        expect(await chartEntries()).toHaveLength(4);
        expect(await brokenBalances(db)).toEqual([]);
    });

    it("takes each advance from its own account and charges each expense to its own account", async () => {
        const res = await as(app, ids.general).post(
            base(),
            body({
                advances: [
                    { date: "2026-11-01", voucherNo: "101", amount: 10000, fromAccountId: ids.bank },
                    { date: "2026-11-02", voucherNo: "", amount: 5000 },
                ],
                expenses: [
                    { date: "2026-11-02", description: "Bata", amount: 4000, isBata: true },
                    { date: "2026-11-02", description: "Tolls", amount: 8000, toAccountId: ids.cash },
                ],
            }),
        );
        expect(res.status).toBe(201);
        expect(res.body.advances.map((a: { fromAccountName: string }) => a.fromAccountName)).toEqual([
            "Bank",
            "Petty Cash (Main)",
        ]);
        expect(res.body.expenses[1]).toMatchObject({ toAccountName: "Cash" });
        expect(await balance(db, ids.bank)).toBe(1000 - 10000);
        expect(await balance(db, ids.cash)).toBe(8000);
        expect(await bal(vehicleExpenses())).toBe(4000);
        // The 3,000 left over goes to the picked account.
        expect(await bal(pettyCash())).toBe(-5000);
        expect(await balance(db, SETTLE)).toBe(3000);
        expect(await bal(vehicleAccount())).toBe(0);
        expect(await brokenBalances(db)).toEqual([]);
    });

    it("posts each fuel row with rupees from its account to the Fuel account, outside the driver's balance", async () => {
        const api = as(app, ids.general);
        const fuel = [
            { date: "2026-11-01", litres: 60, rupees: 21000, meterReading: 1000 },
            { date: "2026-11-02", litres: 20, rupees: 7000, fromAccountId: ids.bank },
            { date: "2026-11-02", litres: 5 }, // no rupees: recorded only
        ];
        const res = await api.post(base(), body({ fuel }));
        expect(res.status).toBe(201);
        expect(res.body.fuel.map((f: { fromAccountName: string }) => f.fromAccountName)).toEqual([
            "Petty Cash (Main)",
            "Bank",
            "Petty Cash (Main)",
        ]);
        const fuelAccount = () => db.account.findFirstOrThrow({ where: { companyId: CO, name: "Fuel" } });
        expect(await bal(fuelAccount())).toBe(28000);
        expect(await bal(pettyCash())).toBe(-15000 - 21000);
        expect(await balance(db, ids.bank)).toBe(1000 - 7000);
        // Fuel doesn't touch the vehicle account or the driver's leftover.
        expect(await bal(vehicleAccount())).toBe(0);
        expect(await balance(db, SETTLE)).toBe(3000);
        expect(await db.transaction.count({ where: { creditAccountId: (await fuelAccount()).id } })).toBe(2);

        const defaults = (await api.get(`${base()}/form-defaults`)).body;
        expect(defaults).toMatchObject({ fuelAccountId: (await fuelAccount()).id, fuelAccountName: "Fuel" });

        // Re-saving re-posts without duplicates; deleting reverses fuel too.
        expect((await api.patch(`${base()}/${res.body.id}`, body({ fuel }))).status).toBe(200);
        expect(await bal(fuelAccount())).toBe(28000);
        expect((await api.post(`${base()}/${res.body.id}/delete`)).status).toBe(201);
        expect(await bal(fuelAccount())).toBe(0);
        expect(await balance(db, ids.bank)).toBe(1000);
        expect(await brokenBalances(db)).toEqual([]);
    });

    it("won't pay fuel from the vehicle's own account or the Fuel account", async () => {
        const api = as(app, ids.general);
        const { vehicleAccountId, fuelAccountId } = (await api.get(`${base()}/form-defaults?vehicleId=${ids.vehicle}`)).body;
        for (const fromAccountId of [vehicleAccountId, fuelAccountId, ids.otherCoAccount]) {
            const res = await api.post(base(), body({ fuel: [{ date: "2026-11-01", litres: 10, rupees: 3500, fromAccountId }] }));
            expect(res.status).toBe(400);
        }
        expect(await db.runningChart.count()).toBe(0);
    });

    it("saves blank optional trip and fuel fields", async () => {
        const res = await as(app, ids.general).post(
            base(),
            body({
                trips: [{ date: "2026-11-01", company: "", start: "Colombo", end: "Kandy", weightTons: "", startMeter: 10, endMeter: 20 }],
                fuel: [{ date: "2026-11-01", litres: 30 }],
            }),
        );
        expect(res.status).toBe(201);
        expect(res.body.trips[0]).toMatchObject({ company: "", weightTons: null, billNo: "", crnNo: "" });
        expect(res.body.fuel[0]).toMatchObject({ litres: 30, rupees: null, meterReading: null });
    });

    it("re-posts on update without duplicates, and reverses everything on delete", async () => {
        const api = as(app, ids.general);
        const { id } = (await api.post(base(), body())).body;
        const updated = await api.patch(`${base()}/${id}`, body({ expenses: [{ date: "2026-11-02", description: "Bata", amount: 5000, isBata: true }] }));
        expect(updated.status).toBe(200);
        expect(updated.body.expenses).toHaveLength(1);
        expect(await chartEntries()).toHaveLength(4);
        expect(await bal(pettyCash())).toBe(-15000);
        expect(await balance(db, SETTLE)).toBe(10000);
        expect(await bal(vehicleAccount())).toBe(0);
        expect(await bal(vehicleExpenses())).toBe(5000);

        expect((await api.post(`${base()}/${id}/delete`)).status).toBe(201);
        expect(await chartEntries()).toHaveLength(0);
        expect(await bal(pettyCash())).toBe(0);
        expect(await balance(db, SETTLE)).toBe(0);
        expect(await bal(vehicleExpenses())).toBe(0);
        expect((await api.get(`${base()}/${id}`)).status).toBe(404);
        expect(await brokenBalances(db)).toEqual([]);
    });

    it("needs a settlement account only when there's a balance", async () => {
        const api = as(app, ids.general);
        const missing = await api.post(base(), body({ settlementAccountId: null }));
        expect(missing.status).toBe(400);
        expect(JSON.stringify(missing.body.message)).toMatch(/settle the driver's balance/);
        const { vehicleAccountId } = (await api.get(`${base()}/form-defaults?vehicleId=${ids.vehicle}`)).body;
        expect((await api.post(base(), body({ settlementAccountId: vehicleAccountId }))).status).toBe(400);
        expect((await api.post(base(), body({ settlementAccountId: ids.otherCoAccount }))).status).toBe(400);
        expect(await db.runningChart.count()).toBe(0);

        // Advances equal expenses: nothing to settle, and a stray pick is dropped.
        const even = await api.post(base(), body({ advances: [{ date: "2026-11-01", amount: 12000 }] }));
        expect(even.status).toBe(201);
        expect(even.body).toMatchObject({ settlementAccountId: null, settlementAccountName: null });
        expect(await chartEntries()).toHaveLength(3);
        expect(await balance(db, SETTLE)).toBe(0);
        expect(await brokenBalances(db)).toEqual([]);
    });

    it("rejects a serial already in use, saving nothing, and suggests the next one", async () => {
        const api = as(app, ids.general);
        expect((await api.post(base(), body())).status).toBe(201);
        const dup = await api.post(base(), body());
        expect(dup.status).toBe(409);
        expect(dup.body.message).toMatch(/0001.*0002/);
        expect(await chartEntries()).toHaveLength(5);
        expect((await api.get(`${base()}/form-defaults`)).body.nextSerialNo).toBe(2);
    });

    it("returns form defaults, creating Petty Cash (Main) once", async () => {
        const api = as(app, ids.general);
        const [a, b] = await Promise.all([
            api.get(`${base()}/form-defaults?vehicleId=${ids.vehicle}`),
            api.get(`${base()}/form-defaults`),
        ]);
        expect(a.status).toBe(200);
        expect(a.body.pettyCashAccountId).toBe(b.body.pettyCashAccountId);
        expect(a.body.vehicleAccountId).toBe((await vehicleAccount()).id);
        expect(b.body.vehicleAccountId).toBeNull();
        expect(a.body.vehicleExpensesAccountId).toBe((await vehicleExpenses()).id);
        expect(await db.account.count({ where: { companyId: CO, name: "Petty Cash (Main)" } })).toBe(1);
    });

    it("blocks editing its entries from the ledger", async () => {
        await as(app, ids.general).post(base(), body());
        const [entry] = await chartEntries();
        const res = await as(app, ids.general).post(`/companies/${CO}/transactions/${entry.id}/delete`);
        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/running chart/);
    });

    it("validates input and company ownership", async () => {
        const api = as(app, ids.general);
        expect((await api.post(base(), body({ trips: [] }))).status).toBe(400);
        expect((await api.post(base(), body({ assistantId: driverId }))).status).toBe(400);
        const advance = (fromAccountId: string) => ({ date: "2026-11-01", amount: 100, fromAccountId });
        const expense = (toAccountId: string) => ({ date: "2026-11-01", description: "X", amount: 1, toAccountId });
        expect((await api.post(base(), body({ advances: [advance(ids.otherCoAccount)] }))).status).toBe(400);
        const { vehicleAccountId } = (await api.get(`${base()}/form-defaults?vehicleId=${ids.vehicle}`)).body;
        expect((await api.post(base(), body({ advances: [advance(vehicleAccountId)] }))).status).toBe(400);
        expect((await api.post(base(), body({ expenses: [expense(vehicleAccountId)] }))).status).toBe(400);
        expect((await as(app, ids.outsider).post(base(OTHER_CO), body())).status).toBe(400); // vehicle/driver belong to CO
        expect((await as(app, ids.outsider).get(base())).status).toBe(403);
        expect(await db.runningChart.count()).toBe(0);
    });
});
