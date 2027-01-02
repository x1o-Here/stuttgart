import type { INestApplication } from "@nestjs/common";
import type { PrismaService } from "../../src/infra/prisma/prisma.service.js";
import { as, balance, brokenBalances, CO, createApp, ids, OTHER_CO, seed, today } from "./helpers.js";

/** Clients, client invoices and their payments. */
describe("sales", () => {
    let app: INestApplication;
    let db: PrismaService;
    let clientId: string;
    let clientAccount: string;
    let invoiceId: string;

    const invoiceBody = (over: Record<string, unknown> = {}) => ({
        taxInvoiceNo: "INV-0001",
        date: today(),
        delivery: { date: today(), address: "Port", reference: "DN-1" },
        client: { id: clientId, name: "Client One" },
        template: { columns: [] },
        lineItems: [
            { date: today(), vehicleNo: "WP-1234", description: "Colombo run", quantity: 2.5, rate: 240, amount: 600, customValues: {} },
            { date: today(), vehicleNo: "WP-1234", rate: 400, amount: 400, customValues: { trip: "A" } },
        ],
        totalAmount: 1000,
        vatAmount: 180,
        totalIncludingVat: 1180,
        ...over,
    });
    const pay = (amount: number, over: Record<string, unknown> = {}) => ({
        date: today(),
        description: "Cheque",
        chequeNo: "  77  ",
        amount,
        creditingAccountId: ids.bank,
        debitingAccountId: clientAccount,
        ...over,
    });
    const invoice = () => db.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
    const base = () => `/companies/${CO}/clients/${clientId}`;

    beforeAll(async () => ({ app, db } = await createApp()));
    afterAll(async () => app.close());
    beforeEach(async () => {
        await seed(db);
        const api = as(app, ids.general);
        const created = await api.post(`/companies/${CO}/clients`, {
            name: "Client One",
            address: "Kandy",
            vatNo: "V1",
            contactNo: "077",
        });
        expect(created.status).toBe(201);
        clientId = created.body.id;
        clientAccount = (await db.account.findFirstOrThrow({ where: { clientId } })).id;
        const inv = await api.post(`${base()}/invoices`, invoiceBody());
        expect(inv.status).toBe(201);
        invoiceId = inv.body.id;
    });
    afterEach(async () => expect(await brokenBalances(db)).toEqual([]));

    it("creating a client also creates its account under the system Client type", async () => {
        const account = await db.account.findFirstOrThrow({ where: { clientId }, include: { accountType: true } });
        expect(account.accountType.name).toBe("Client");
        expect(account.accountType.isSystem).toBe(true);
        const entries = await db.auditLog.findMany({ where: { description: { startsWith: "Client" } } });
        expect(entries.map((e) => e.description).sort()).toEqual([
            "Client account created: Client One",
            "Client created: Client One",
        ]);
    });

    it("stores the invoice with its lines and the full total outstanding", async () => {
        const row = await invoice();
        expect(Number(row.outstandingAmount)).toBe(1180);
        expect(row.status).toBe("issued");
        const lines = await db.invoiceLineItem.findMany({ where: { invoiceId }, orderBy: { position: "asc" } });
        expect(lines.map((l) => Number(l.quantity))).toEqual([2.5, 1]);
        expect(lines.map((l) => l.description)).toEqual(["Colombo run", ""]);
    });

    it("issuing an invoice credits the client's account and debits Sales", async () => {
        const row = await invoice();
        const entry = await db.transaction.findUniqueOrThrow({ where: { id: row.transactionId! } });
        expect(Number(entry.amount)).toBe(1180);
        expect(entry.creditAccountId).toBe(clientAccount);
        expect(entry.tags).toEqual(["invoice", "INV-0001"]);
        const sales = await db.account.findUniqueOrThrow({
            where: { id: entry.debitAccountId! },
            include: { accountType: true },
        });
        expect(sales.name).toBe("Sales");
        expect(sales.accountType.isSystem).toBe(true);
        expect(await balance(db, clientAccount)).toBe(1180); // positive: the client owes us
        expect(await balance(db, sales.id)).toBe(-1180);
    });

    it("a second invoice reuses the same Sales account", async () => {
        const res = await as(app, ids.general).post(`${base()}/invoices`, invoiceBody({ taxInvoiceNo: "INV-0002" }));
        expect(res.status).toBe(201);
        expect(await db.account.count({ where: { name: "Sales" } })).toBe(1);
        expect(await balance(db, clientAccount)).toBe(2360);
    });

    it("editing an invoice reposts its entry at the new total", async () => {
        const res = await as(app, ids.general).put(
            `${base()}/invoices/${invoiceId}`,
            invoiceBody({
                lineItems: [{ date: today(), vehicleNo: "WP-1234", rate: 500, amount: 500, customValues: {} }],
                totalAmount: 500,
                vatAmount: 90,
                totalIncludingVat: 590,
            }),
        );
        expect(res.status).toBe(200);
        expect(await db.transaction.count({ where: { tags: { has: "invoice" } } })).toBe(1);
        expect(await balance(db, clientAccount)).toBe(590);
    });

    it("subtracts deductions, and keeps them apart from the line items", async () => {
        const api = as(app, ids.general);
        const deduction = { date: today(), vehicleNo: "-", description: "Fuel advance", rate: 200, amount: 200, customValues: {} };
        const url = `${base()}/invoices/${invoiceId}`;
        const body = invoiceBody({ deductions: [deduction], totalAmount: 800, vatAmount: 144, totalIncludingVat: 944 });
        expect((await api.put(url, body)).status).toBe(200);
        expect(Number((await invoice()).totalIncludingVat)).toBe(944);
        expect(await balance(db, clientAccount)).toBe(944);
        const saved = await db.invoiceLineItem.findMany({ where: { invoiceId }, orderBy: [{ isDeduction: "asc" }, { position: "asc" }] });
        expect(saved.map((line) => [line.isDeduction, line.position, Number(line.amount)])).toEqual([
            [false, 1, 600],
            [false, 2, 400],
            [true, 1, 200],
        ]);

        // Totals that ignore the deduction, negative amounts and deducting too much are refused.
        expect((await api.put(url, invoiceBody({ deductions: [deduction] }))).status).toBe(400);
        const negative = { ...deduction, amount: -200 };
        expect((await api.put(url, { ...body, deductions: [negative], totalAmount: 1200, vatAmount: 216, totalIncludingVat: 1416 })).status).toBe(400);
        const tooMuch = { ...deduction, amount: 1500 };
        expect((await api.put(url, { ...body, deductions: [tooMuch], totalAmount: -500, vatAmount: -90, totalIncludingVat: -590 })).status).toBe(400);
    });

    it("an invoice issued before invoices were posted stays unposted when edited", async () => {
        // Simulate an invoice from before this change: no ledger entry.
        const { transactionId } = await invoice();
        const entry = await db.transaction.findUniqueOrThrow({ where: { id: transactionId! } });
        await db.transaction.delete({ where: { id: entry.id } });
        await db.account.updateMany({
            where: { id: { in: [entry.debitAccountId!, entry.creditAccountId!] } },
            data: { balance: 0 },
        });
        const res = await as(app, ids.general).put(`${base()}/invoices/${invoiceId}`, invoiceBody());
        expect(res.status).toBe(200);
        expect((await invoice()).transactionId).toBeNull();
        expect(await balance(db, clientAccount)).toBe(0);
    });

    it("deleting an invoice takes its entry back out", async () => {
        const res = await as(app, ids.general).delete(`${base()}/invoices/${invoiceId}`);
        expect(res.status).toBe(200);
        expect((await invoice()).transactionId).toBeNull();
        expect(await db.transaction.count()).toBe(0);
        expect(await balance(db, clientAccount)).toBe(0);
    });

    it("an invoice with payments can't be deleted", async () => {
        const api = as(app, ids.general);
        const paymentId = (await api.post(`${base()}/invoices/${invoiceId}/payments`, pay(500))).body.id;
        const blocked = await api.delete(`${base()}/invoices/${invoiceId}`);
        expect(blocked.status).toBe(400);
        expect(blocked.body.message).toBe("This invoice has payments. Delete its payments first.");
        expect((await invoice()).entityStatus).toBe(true);
        expect(await balance(db, clientAccount)).toBe(680);

        await api.delete(`${base()}/invoices/${invoiceId}/payments/${paymentId}`);
        expect((await api.delete(`${base()}/invoices/${invoiceId}`)).status).toBe(200);
        expect(await balance(db, clientAccount)).toBe(0);
    });

    it("the invoice entry can't be corrected or deleted from the ledger", async () => {
        const { transactionId } = await invoice();
        const res = await as(app, ids.general).post(`/companies/${CO}/transactions/${transactionId}/delete`);
        expect(res.status).toBe(400);
        expect(res.body.message).toContain("belongs to an invoice");
    });

    it("a payment must be debited from the client's own account", async () => {
        const res = await as(app, ids.general).post(
            `${base()}/invoices/${invoiceId}/payments`,
            pay(100, { debitingAccountId: ids.cash }),
        );
        expect(res.status).toBe(400);
        expect(res.body.message).toContain("client's own account");
    });

    it("rejects totals that don't add up", async () => {
        const res = await as(app, ids.general).post(`${base()}/invoices`, invoiceBody({ totalAmount: 900 }));
        expect(res.status).toBe(400);
        expect(res.body.message).toContain("don't add up");
    });

    it("a payment posts to the ledger and reduces what's outstanding", async () => {
        const res = await as(app, ids.general).post(`${base()}/invoices/${invoiceId}/payments`, pay(500));
        expect(res.status).toBe(201);
        expect(Number((await invoice()).outstandingAmount)).toBe(680);
        expect((await invoice()).status).toBe("partial");
        expect(await balance(db, ids.bank)).toBe(1500);
        expect(await balance(db, clientAccount)).toBe(680); // 1180 invoiced − 500 paid
        const payment = await db.invoicePayment.findUniqueOrThrow({
            where: { id: res.body.id },
            include: { transaction: true },
        });
        expect(payment.chequeNo).toBe("77");
        expect(payment.transaction?.tags).toEqual(["invoice-payment", "INV-0001"]);
    });

    it("editing a payment replaces its ledger entry instead of adding one", async () => {
        const api = as(app, ids.general);
        const id = (await api.post(`${base()}/invoices/${invoiceId}/payments`, pay(500))).body.id;
        const res = await api.put(`${base()}/invoices/${invoiceId}/payments/${id}`, pay(300, { creditingAccountId: ids.cash }));
        expect(res.status).toBe(200);
        expect(await db.transaction.count({ where: { tags: { has: "invoice-payment" } } })).toBe(1);
        expect(await balance(db, ids.bank)).toBe(1000); // moved off the bank…
        expect(await balance(db, ids.cash)).toBe(300); // …onto cash
        expect(Number((await invoice()).outstandingAmount)).toBe(880);
    });

    it("paying in full marks the invoice paid; deleting a payment reopens it", async () => {
        const api = as(app, ids.manager); // a paid invoice is locked for general users
        await api.post(`${base()}/invoices/${invoiceId}/payments`, pay(1000));
        const last = (await api.post(`${base()}/invoices/${invoiceId}/payments`, pay(180))).body.id;
        expect((await invoice()).status).toBe("paid");
        expect(Number((await invoice()).outstandingAmount)).toBe(0);

        const res = await api.delete(`${base()}/invoices/${invoiceId}/payments/${last}`);
        expect(res.status).toBe(200);
        expect((await invoice()).status).toBe("partial");
        expect(Number((await invoice()).outstandingAmount)).toBe(180);
        const deleted = await db.invoicePayment.findUniqueOrThrow({ where: { id: last } });
        expect(deleted.entityStatus).toBe(false);
        expect(deleted.transactionId).toBeNull();
        expect(await balance(db, ids.bank)).toBe(2000);
    });

    it("blocks changing a payment's entry from the ledger", async () => {
        const api = as(app, ids.general);
        const id = (await api.post(`${base()}/invoices/${invoiceId}/payments`, pay(300))).body.id;
        const { transactionId } = await db.invoicePayment.findUniqueOrThrow({ where: { id } });
        const res = await api.post(`/companies/${CO}/transactions/${transactionId}/delete`);
        expect(res.status).toBe(400);
        expect(res.body.message).toContain("belongs to a payment");
        expect(Number((await invoice()).outstandingAmount)).toBe(880);
    });

    it("blocks overpaying and completing an invoice that isn't fully paid", async () => {
        const api = as(app, ids.general);
        const over = await api.post(`${base()}/invoices/${invoiceId}/payments`, pay(2000));
        expect(over.status).toBe(400);
        expect(over.body.message).toContain("cannot exceed 1180.00");
        expect((await api.post(`${base()}/invoices/${invoiceId}/complete`)).status).toBe(400);
    });

    it("won't lower an invoice total below what's already paid", async () => {
        const api = as(app, ids.general);
        await api.post(`${base()}/invoices/${invoiceId}/payments`, pay(700));
        const lines = [{ date: today(), vehicleNo: "", rate: 500, amount: 500, customValues: {} }];
        const res = await api.put(
            `${base()}/invoices/${invoiceId}`,
            invoiceBody({ lineItems: lines, totalAmount: 500, vatAmount: 90, totalIncludingVat: 590 }),
        );
        expect(res.status).toBe(400);
    });

    it("lists every live invoice of the company, and drops deleted ones", async () => {
        const api = as(app, ids.general);
        const res = await api.get(`/companies/${CO}/invoices`);
        expect(res.status).toBe(200);
        expect(res.body).toEqual([expect.objectContaining({ id: invoiceId, clientId, clientName: "Client One" })]);
        await api.delete(`${base()}/invoices/${invoiceId}`);
        expect((await api.get(`/companies/${CO}/invoices`)).body).toEqual([]);
        expect((await as(app, ids.outsider).get(`/companies/${CO}/invoices`)).status).toBe(403);
    });

    it("deleting an invoice cancels it and hides it", async () => {
        const res = await as(app, ids.general).delete(`${base()}/invoices/${invoiceId}`);
        expect(res.status).toBe(200);
        expect((await invoice()).entityStatus).toBe(false);
        expect((await invoice()).status).toBe("cancelled");
    });

    it("saves one template per client", async () => {
        const api = as(app, ids.general);
        const body = { columns: [{ id: "c1", key: "trip", label: "Trip" }], signing: {}, supplier: { name: "Main Co" } };
        expect((await api.put(`${base()}/template`, body)).status).toBe(200);
        expect((await api.put(`${base()}/template`, body)).status).toBe(200);
        expect(await db.invoiceTemplate.count({ where: { clientId } })).toBe(1);
        const actions = await db.auditLog.findMany({ where: { description: { startsWith: "Invoice template" } } });
        expect(actions.map((a) => a.action)).toEqual(["create", "update"]);
    });

    it("rejects VAT on invoices of a company not registered for VAT", async () => {
        await db.company.update({ where: { id: CO }, data: { vatRegistered: false } });
        const api = as(app, ids.general);
        const withVat = await api.post(`${base()}/invoices`, invoiceBody({ taxInvoiceNo: "INV-0002" }));
        expect(withVat.status).toBe(400);
        const noVat = await api.post(
            `${base()}/invoices`,
            invoiceBody({ taxInvoiceNo: "INV-0002", vatAmount: 0, totalIncludingVat: 1000 }),
        );
        expect(noVat.status).toBe(201);
        await db.company.update({ where: { id: CO }, data: { vatRegistered: true } });
    });

    it("keeps the template's amount formula", async () => {
        const api = as(app, ids.general);
        const settings = { amountFormula: "{quantity} * {rate} - {discount}" };
        const body = { columns: [], signing: {}, supplier: {}, settings };
        expect((await api.put(`${base()}/template`, body)).status).toBe(200);
        const row = await db.invoiceTemplate.findUniqueOrThrow({ where: { clientId } });
        expect(row.settings).toEqual(settings);
    });

    it("a client needs only a name", async () => {
        const api = as(app, ids.general);
        const blank = { address: "", vatNo: "", contactNo: "" };
        expect((await api.post(`/companies/${CO}/clients`, { name: "Walk-in", ...blank })).status).toBe(201);
        expect((await api.post(`/companies/${CO}/clients`, { name: " ", ...blank })).status).toBe(400);
    });

    describe("changing a paid invoice", () => {
        let paymentId: string;
        const requests = () => `/companies/${CO}/invoices/${invoiceId}/change-requests`;
        const access = async (uid: string) =>
            (await as(app, uid).get(`/companies/${CO}/invoices/${invoiceId}/change-access`)).body;
        const ask = async (reason = "Wrong bank account") =>
            as(app, ids.general).post(requests(), { reason });
        const decide = (id: string, approve: boolean, note = "", uid: string = ids.manager) =>
            as(app, uid).post(`/companies/${CO}/invoice-change-requests/${id}/decide`, { approve, note });
        const unread = async (uid: string) => (await as(app, uid).get("/notifications")).body.unread;
        const moveToCash = (uid: string) =>
            as(app, uid).put(`${base()}/invoices/${invoiceId}/payments/${paymentId}`, pay(1180, { creditingAccountId: ids.cash }));

        beforeEach(async () => {
            paymentId = (await as(app, ids.general).post(`${base()}/invoices/${invoiceId}/payments`, pay(1180))).body.id;
            expect((await invoice()).status).toBe("paid");
        });

        it("is refused to a general user in every way", async () => {
            const api = as(app, ids.general);
            const results = [
                await moveToCash(ids.general),
                await api.delete(`${base()}/invoices/${invoiceId}/payments/${paymentId}`),
                await api.put(`${base()}/invoices/${invoiceId}`, invoiceBody()),
                await api.delete(`${base()}/invoices/${invoiceId}`),
            ];
            expect(results.map((r) => r.status)).toEqual([403, 403, 403, 403]);
            expect(results[0].body.message).toBe("This invoice is paid. A manager has to approve the change first.");
            expect(await balance(db, ids.bank)).toBe(2180);
            expect((await access(ids.general)).canChange).toBe(false);
        });

        it("is open to a manager without asking", async () => {
            expect((await moveToCash(ids.manager)).status).toBe(200);
            expect(await balance(db, ids.cash)).toBe(1180);
            expect((await invoice()).status).toBe("paid");
            expect((await as(app, ids.manager).post(requests(), { reason: "x" })).status).toBe(400);
        });

        it("request → manager's notifications → approval opens it to that user only", async () => {
            const { body: request, status } = await ask();
            expect(status).toBe(201);
            const inbox = (await as(app, ids.manager).get("/notifications")).body;
            expect(inbox.unread).toBe(1);
            expect(inbox.items).toEqual([
                expect.objectContaining({ id: request.id, requestedBy: "General", reason: "Wrong bank account", status: "pending" }),
            ]);
            expect((await as(app, ids.outsider).get("/notifications")).body).toEqual({ items: [], unread: 0 });
            expect((await moveToCash(ids.general)).status).toBe(403); // asking isn't enough

            expect((await decide(request.id, true)).status).toBe(200);
            expect(await unread(ids.manager)).toBe(0);
            expect(await unread(ids.general)).toBe(1);
            await as(app, ids.general).post("/notifications/seen");
            expect(await unread(ids.general)).toBe(0);

            await db.user.create({ data: { id: "u-second", username: "Second", email: "s@test.lk", companies: { create: { companyId: CO } } } });
            expect((await moveToCash("u-second")).status).toBe(403);
            expect((await moveToCash(ids.general)).status).toBe(200);
            // Still open for a second change after the first.
            expect((await as(app, ids.general).put(`${base()}/invoices/${invoiceId}`, invoiceBody())).status).toBe(200);
        });

        it("an approval runs out", async () => {
            const id = (await ask()).body.id;
            await decide(id, true);
            await db.invoiceChangeRequest.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
            expect((await moveToCash(ids.general)).status).toBe(403);
            expect((await ask("Again")).status).toBe(201);
        });

        it("declining keeps it locked and tells the user why", async () => {
            const id = (await ask()).body.id;
            await decide(id, false, "Already reconciled");
            const state = await access(ids.general);
            expect(state).toMatchObject({ canChange: false, request: { status: "declined", note: "Already reconciled", decidedBy: "Manager" } });
            expect((await moveToCash(ids.general)).status).toBe(403);
        });

        it("only managers and admins of the company answer, once", async () => {
            const id = (await ask()).body.id;
            expect((await ask()).status).toBe(409); // one open request at a time
            expect((await decide(id, true, "", ids.general)).status).toBe(403);
            expect((await decide(id, true, "", ids.outsider)).status).toBe(403);
            expect((await as(app, ids.outsider).post(`/companies/${OTHER_CO}/invoice-change-requests/${id}/decide`, { approve: true, note: "" })).status).toBe(404);
            expect((await decide(id, false, "", ids.admin)).status).toBe(200);
            const late = await decide(id, true);
            expect(late.status).toBe(409);
            expect(late.body.message).toBe("Admin has already declined this request.");
        });
    });

    it("the invoice number code and cheque payee are company settings", async () => {
        const patch = (uid: string, body: object) => as(app, uid).patch(`/companies/${CO}/settings`, body);
        const saved = await patch(ids.manager, { invoiceCode: " kdy ", chequePayee: "Main Co (Pvt) Ltd" });
        expect(saved.body).toMatchObject({ invoiceCode: "KDY", chequePayee: "Main Co (Pvt) Ltd", vatRegistered: true });
        expect((await patch(ids.manager, { vatRegistered: false })).body).toMatchObject({ invoiceCode: "KDY", vatRegistered: false });
        expect((await patch(ids.manager, { invoiceCode: "A_1" })).status).toBe(400);
        expect((await patch(ids.general, { invoiceCode: "X" })).status).toBe(403);
    });

    describe("invoice numbers", () => {
        const nextNumber = async (company = CO, user = ids.general) =>
            (await as(app, user).get(`/companies/${company}/invoices/next-number`)).body.sequence;

        /** A client and invoice in the other company, created by its only member. */
        const otherCompanyInvoice = async (taxInvoiceNo: string) => {
            const api = as(app, ids.outsider);
            const client = await api.post(`/companies/${OTHER_CO}/clients`, {
                name: "Their client",
                address: "Galle",
                vatNo: "V2",
                contactNo: "071",
            });
            return api.post(
                `/companies/${OTHER_CO}/clients/${client.body.id}/invoices`,
                invoiceBody({ taxInvoiceNo, client: { id: client.body.id, name: "Their client" } }),
            );
        };

        it("stores the running number and suggests the next one across companies", async () => {
            expect((await invoice()).sequenceNo).toBe(1);
            expect(await nextNumber()).toBe(2);
            expect((await otherCompanyInvoice("26JUL_DMKT_0240")).status).toBe(201);
            expect(await nextNumber()).toBe(241);
            expect(await nextNumber(OTHER_CO, ids.outsider)).toBe(241);
        });

        it("rejects a running number already used in any company", async () => {
            const res = await otherCompanyInvoice("26JUL_DMKT_0001");
            expect(res.status).toBe(409);
            expect(res.body.message).toBe(
                "Invoice number 0001 is already used by another invoice. The next free number is 0002.",
            );
        });

        it("rejects a number without a running number", async () => {
            const res = await as(app, ids.general).post(`${base()}/invoices`, invoiceBody({ taxInvoiceNo: "INV-ABC" }));
            expect(res.status).toBe(400);
        });

        it("editing an invoice can keep its own number", async () => {
            const res = await as(app, ids.general).put(`${base()}/invoices/${invoiceId}`, invoiceBody({ taxInvoiceNo: "26JUL_DMKT_0001" }));
            expect(res.status).toBe(200);
            expect((await invoice()).taxInvoiceNo).toBe("26JUL_DMKT_0001");
        });

        it("deleting the newest invoice frees its number", async () => {
            const api = as(app, ids.general);
            const second = await api.post(`${base()}/invoices`, invoiceBody({ taxInvoiceNo: "26JUL_DMKT_0002" }));
            expect(await nextNumber()).toBe(3);
            await api.delete(`${base()}/invoices/${second.body.id}`);
            expect(await nextNumber()).toBe(2);
            expect((await api.post(`${base()}/invoices`, invoiceBody({ taxInvoiceNo: "26AUG_DMKT_0002" }))).status).toBe(201);
        });
    });
});
