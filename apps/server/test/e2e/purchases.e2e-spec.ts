import type { INestApplication } from "@nestjs/common";
import type { PrismaService } from "../../src/infra/prisma/prisma.service.js";
import { as, balance, brokenBalances, CO, createApp, ids, seed, today } from "./helpers.js";

/** Suppliers, supplier invoices (VAT split, unique tax numbers) and payments. */
describe("purchases", () => {
    let app: INestApplication;
    let db: PrismaService;
    let supplierId: string;
    let supplierAccount: string;

    const supplierBody = { name: "Parts Ltd", tin: "T1", address: "Galle", supplierType: "Spare parts", contactNo: "071" };
    const invoiceBody = (over: Record<string, unknown> = {}) => ({
        taxInvoiceNo: "sup000000000001",
        date: today(),
        totalIncludingVat: 1180,
        lineItems: [{ id: "l1", description: "Tyres", quantity: 2 }],
        ...over,
    });
    const pay = (amount: number) => ({
        date: today(),
        description: "Cheque",
        chequeNo: "1",
        amount,
        debitingAccountId: ids.bank,
        creditingAccountId: supplierAccount,
    });
    const base = () => `/companies/${CO}/suppliers/${supplierId}`;

    beforeAll(async () => ({ app, db } = await createApp()));
    afterAll(async () => app.close());
    beforeEach(async () => {
        await seed(db);
        await db.supplierType.create({ data: { companyId: CO, name: "Spare parts" } });
        const created = await as(app, ids.general).post(`/companies/${CO}/suppliers`, supplierBody);
        expect(created.status).toBe(201);
        supplierId = created.body.id;
        supplierAccount = (await db.account.findFirstOrThrow({ where: { supplierId } })).id;
    });
    afterEach(async () => expect(await brokenBalances(db)).toEqual([]));

    it("requires the same fields as the supplier form", async () => {
        const res = await as(app, ids.general).post(`/companies/${CO}/suppliers`, { ...supplierBody, tin: "", address: "", contactNo: "" });
        expect(res.status).toBe(400);
        expect(res.body.message).toEqual(["tin: TIN is required", "address: Address is required"]);
        const noPhone = await as(app, ids.general).post(`/companies/${CO}/suppliers`, { ...supplierBody, name: "No Phone", contactNo: "" });
        expect(noPhone.status).toBe(201);
    });

    it("renaming a supplier renames its account", async () => {
        const res = await as(app, ids.general).patch(base(), { ...supplierBody, name: "Parts (Pvt) Ltd" });
        expect(res.status).toBe(200);
        expect((await db.account.findUniqueOrThrow({ where: { id: supplierAccount } })).name).toBe("Parts (Pvt) Ltd");
    });

    it("splits VAT out of the total and normalizes the tax number", async () => {
        const res = await as(app, ids.general).post(`${base()}/invoices`, invoiceBody());
        expect(res.status).toBe(201);
        const inv = await db.supplierInvoice.findUniqueOrThrow({ where: { id: res.body.id } });
        expect(inv.taxInvoiceNo).toBe("SUP000000000001");
        expect(Number(inv.billAmount)).toBe(1000);
        expect(Number(inv.vatAmount)).toBe(180);
        expect(Number(inv.outstandingAmount)).toBe(1180);
    });

    it("claims no VAT when the company isn't registered for VAT", async () => {
        const off = await as(app, ids.manager).patch(`/companies/${CO}/settings`, { vatRegistered: false });
        expect(off.status).toBe(200);
        expect(off.body.vatRegistered).toBe(false);
        const res = await as(app, ids.general).post(`${base()}/invoices`, invoiceBody());
        expect(res.status).toBe(201);
        const inv = await db.supplierInvoice.findUniqueOrThrow({ where: { id: res.body.id } });
        expect(Number(inv.billAmount)).toBe(1180);
        expect(Number(inv.vatAmount)).toBe(0);
        expect(Number(inv.totalIncludingVat)).toBe(1180);
    });

    it("only managers and admins change the VAT setting", async () => {
        const res = await as(app, ids.general).patch(`/companies/${CO}/settings`, { vatRegistered: false });
        expect(res.status).toBe(403);
    });

    it("allows each live tax number once per company, and frees it on delete", async () => {
        const api = as(app, ids.general);
        const first = (await api.post(`${base()}/invoices`, invoiceBody())).body.id;
        const dup = await api.post(`${base()}/invoices`, invoiceBody({ taxInvoiceNo: "SUP000000000001" }));
        expect(dup.status).toBe(400);
        expect(dup.body.message).toBe("Tax invoice no SUP000000000001 already exists for Parts Ltd.");
        expect((await api.delete(`${base()}/invoices/${first}`)).status).toBe(200);
        expect((await api.post(`${base()}/invoices`, invoiceBody())).status).toBe(201);
    });

    it("records the tax number as printed, whatever its length", async () => {
        const api = as(app, ids.general);
        const res = await api.post(`${base()}/invoices`, invoiceBody({ taxInvoiceNo: " No.  45 (a) " }));
        expect(res.status).toBe(201);
        expect((await db.supplierInvoice.findUniqueOrThrow({ where: { id: res.body.id } })).taxInvoiceNo).toBe("NO. 45 (A)");
        // Only spacing and capitals differ, so it's the same number.
        expect((await api.post(`${base()}/invoices`, invoiceBody({ taxInvoiceNo: "no. 45 (A)" }))).status).toBe(400);
    });

    it("validates the tax number and line quantities", async () => {
        const api = as(app, ids.general);
        expect((await api.post(`${base()}/invoices`, invoiceBody({ taxInvoiceNo: "  " }))).status).toBe(400);
        expect((await api.post(`${base()}/invoices`, invoiceBody({ taxInvoiceNo: "9".repeat(51) }))).status).toBe(400);
        const badQty = await api.post(`${base()}/invoices`, invoiceBody({ lineItems: [{ description: "Tyres", quantity: 1.5 }] }));
        expect(badQty.status).toBe(400);
        expect(badQty.body.message).toContain("whole number");
    });

    it("payments move money from our account to the supplier's and track what's outstanding", async () => {
        const api = as(app, ids.general);
        const invoiceId = (await api.post(`${base()}/invoices`, invoiceBody())).body.id;
        const paymentId = (await api.post(`${base()}/invoices/${invoiceId}/payments`, pay(500))).body.id;
        expect(await balance(db, ids.bank)).toBe(500);
        expect(await balance(db, supplierAccount)).toBe(-680); // −1180 invoiced + 500 paid

        await api.put(`${base()}/invoices/${invoiceId}/payments/${paymentId}`, pay(600));
        expect(await balance(db, ids.bank)).toBe(400);
        let inv = await db.supplierInvoice.findUniqueOrThrow({ where: { id: invoiceId } });
        expect(Number(inv.outstandingAmount)).toBe(580);
        expect(inv.status).toBe("partial");

        expect((await api.delete(`${base()}/invoices/${invoiceId}`)).status).toBe(400); // has payments
        expect((await api.post(`${base()}/invoices/${invoiceId}/payments`, pay(581))).status).toBe(400); // overpay

        await api.delete(`${base()}/invoices/${invoiceId}/payments/${paymentId}`);
        inv = await db.supplierInvoice.findUniqueOrThrow({ where: { id: invoiceId } });
        expect(Number(inv.outstandingAmount)).toBe(1180);
        expect(inv.status).toBe("issued");
        expect(await balance(db, ids.bank)).toBe(1000);
        expect(await balance(db, supplierAccount)).toBe(-1180);
    });

    it("recording an invoice debits the supplier's account and credits Purchases", async () => {
        const api = as(app, ids.general);
        const invoiceId = (await api.post(`${base()}/invoices`, invoiceBody())).body.id;
        const inv = await db.supplierInvoice.findUniqueOrThrow({ where: { id: invoiceId }, include: { transaction: true } });
        expect(inv.transaction?.debitAccountId).toBe(supplierAccount);
        expect(inv.transaction?.tags).toEqual(["supplier-invoice", "SUP000000000001"]);
        const purchases = await db.account.findUniqueOrThrow({ where: { id: inv.transaction!.creditAccountId! } });
        expect(purchases.name).toBe("Purchases");
        expect(await balance(db, supplierAccount)).toBe(-1180); // negative: we owe the supplier
        expect(await balance(db, purchases.id)).toBe(1180);

        expect((await api.put(`${base()}/invoices/${invoiceId}`, invoiceBody({ totalIncludingVat: 590 }))).status).toBe(200);
        expect(await db.transaction.count({ where: { tags: { has: "supplier-invoice" } } })).toBe(1);
        expect(await balance(db, supplierAccount)).toBe(-590);

        expect((await api.delete(`${base()}/invoices/${invoiceId}`)).status).toBe(200);
        expect(await db.transaction.count()).toBe(0);
        expect(await balance(db, supplierAccount)).toBe(0);
    });

    it("a payment must be credited to the supplier's own account", async () => {
        const api = as(app, ids.general);
        const invoiceId = (await api.post(`${base()}/invoices`, invoiceBody())).body.id;
        const res = await api.post(`${base()}/invoices/${invoiceId}/payments`, { ...pay(100), creditingAccountId: ids.cash });
        expect(res.status).toBe(400);
        expect(res.body.message).toContain("supplier’s own account");
    });
});
