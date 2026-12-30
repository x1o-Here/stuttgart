import type { INestApplication } from "@nestjs/common";
import type { PrismaService } from "../../src/infra/prisma/prisma.service.js";
import { as, CO, createApp, ids, OTHER_CO, seed } from "./helpers.js";

/** Who may do what: sign-in, removed accounts, roles and company boundaries. */
describe("access", () => {
    let app: INestApplication;
    let db: PrismaService;

    beforeAll(async () => ({ app, db } = await createApp()));
    afterAll(async () => app.close());
    beforeEach(async () => seed(db));

    it("needs a valid token, except for /health", async () => {
        expect((await as(app, null).get("/health")).status).toBe(200);
        expect((await as(app, null).get("/me")).status).toBe(401);
        expect((await as(app, "bad-token").get("/me")).status).toBe(401);
    });

    it("rejects removed accounts and signed-in users without a profile", async () => {
        const removed = await as(app, ids.removed).get("/me");
        expect(removed.status).toBe(403);
        expect(removed.body.message).toMatch(/removed/);
        expect((await as(app, "u-nobody").get("/me")).status).toBe(403);
    });

    it("/me returns the profile and only the user's companies", async () => {
        const res = await as(app, ids.general).get("/me");
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ uid: ids.general, role: "general", companies: [{ id: CO, name: "Main Co" }] });
    });

    it("blocks companies the user doesn't belong to", async () => {
        expect((await as(app, ids.general).get(`/companies/${OTHER_CO}/docs/accounts`)).status).toBe(403);
        expect((await as(app, ids.outsider).get(`/companies/${CO}/lookups`)).status).toBe(403);
        expect((await as(app, ids.general).post(`/companies/${OTHER_CO}/transactions`, {})).status).toBe(403);
    });

    it("can't reach another company's records through your own company", async () => {
        // A client that exists, but in the other company.
        await db.client.create({ data: { id: "cl-other", companyId: OTHER_CO, name: "Theirs" } });
        const api = as(app, ids.admin);
        expect((await api.get(`/companies/${CO}/clients/cl-other`)).status).toBe(404);
        expect((await api.patch(`/companies/${CO}/clients/cl-other/status`, { status: "inactive" })).status).toBe(404);
        const docs = await api.get(`/companies/${CO}/docs/clients/cl-other`);
        expect(docs.body.doc).toBeNull();
    });

    it("only admins and managers manage users, companies and the audit log", async () => {
        const general = as(app, ids.general);
        expect((await general.get("/users")).status).toBe(403);
        expect((await general.get("/audit-logs")).status).toBe(403);
        expect((await general.post("/companies", { name: "X", address: "A", telephoneNo: "1", tin: "T" })).status).toBe(403);
        expect((await as(app, ids.manager).get("/users")).status).toBe(200);
    });

    it("a manager only manages companies they belong to; an admin manages any", async () => {
        const body = { name: "Renamed", address: "A", telephoneNo: "1", tin: "T" };
        expect((await as(app, ids.manager).patch(`/companies/${OTHER_CO}`, body)).status).toBe(403);
        expect((await as(app, ids.admin).patch(`/companies/${OTHER_CO}`, body)).status).toBe(200);
    });

    it("managers see audit entries for their companies only; admins see all", async () => {
        await db.auditLog.createMany({
            data: [
                { companyId: CO, action: "create", description: "ours" },
                { companyId: OTHER_CO, action: "create", description: "theirs" },
            ],
        });
        const manager = await as(app, ids.manager).get("/audit-logs");
        expect(manager.body.map((l: { description: string }) => l.description)).toEqual(["ours"]);
        const admin = await as(app, ids.admin).get("/audit-logs");
        expect(admin.body).toHaveLength(2);
    });

    it("audit entries link to records that can be opened", async () => {
        await db.client.createMany({
            data: [
                { id: "cl-1", companyId: CO, name: "Ours" },
                { id: "cl-gone", companyId: CO, name: "Deleted", entityStatus: false },
                { id: "cl-other", companyId: OTHER_CO, name: "Theirs" },
            ],
        });
        await db.transaction.create({
            data: { id: "tx-1", companyId: CO, date: new Date(), amount: 5, description: "x", debitAccountId: ids.bank, creditAccountId: ids.cash },
        });
        const entry = (entityId: string, companyId: string | null) => ({ companyId, entityId, action: "update", description: entityId });
        await db.auditLog.createMany({
            data: [entry("cl-1", CO), entry("cl-gone", CO), entry("cl-other", OTHER_CO), entry("tx-1", CO), entry(ids.general, null)],
        });
        const { body } = await as(app, ids.admin).get("/audit-logs");
        const records = Object.fromEntries(
            body.map((l: { description: string; record: unknown }) => [l.description, l.record]),
        );
        expect(records).toEqual({
            "cl-1": { kind: "client", id: "cl-1" },
            "cl-gone": null,
            "cl-other": null, // the admin isn't in that company
            "tx-1": { kind: "account", id: ids.bank },
            [ids.general]: null,
        });
    });

    describe("edit access", () => {
        const change = (caller: string, uid: string, role: string, companies: string[] = [CO]) =>
            as(app, caller).patch(`/users/${uid}/access`, { role, companies });

        it("admins and managers change a user's role and companies, effective at once", async () => {
            expect((await change(ids.manager, ids.general, "manager", [OTHER_CO])).status).toBe(200);
            const me = await as(app, ids.general).get("/me");
            expect(me.body).toMatchObject({ role: "manager", companies: [{ id: OTHER_CO }] });
            expect((await as(app, ids.general).get(`/companies/${CO}/lookups`)).status).toBe(403);
            const log = await db.auditLog.findFirstOrThrow({ where: { entityId: ids.general } });
            expect(log.description).toBe(
                "Access changed for General: role General User → Manager; added to Other Co; removed from Main Co",
            );
        });

        it("nobody else can, and saving without a change records nothing", async () => {
            expect((await change(ids.general, ids.general, "admin")).status).toBe(403);
            await db.user.update({ where: { id: ids.general }, data: { role: "technician" } });
            expect((await change(ids.general, ids.general, "admin")).status).toBe(403);
            expect((await change(ids.admin, ids.general, "technician")).status).toBe(200);
            expect(await db.auditLog.count()).toBe(0);
        });

        it("managers can't touch admins, make admins or change themselves", async () => {
            expect((await change(ids.manager, ids.admin, "general")).status).toBe(403);
            expect((await change(ids.manager, ids.general, "admin")).status).toBe(403);
            expect((await change(ids.manager, ids.manager, "manager", [CO, OTHER_CO])).status).toBe(403);
        });

        it("admins can change their own companies but not their own role", async () => {
            expect((await change(ids.admin, ids.admin, "general")).status).toBe(400);
            expect((await change(ids.admin, ids.admin, "admin", [CO, OTHER_CO])).status).toBe(200);
        });

        it("keeps access to inactive companies, and refuses bad choices", async () => {
            await db.company.update({ where: { id: OTHER_CO }, data: { entityStatus: false } });
            await db.userCompany.create({ data: { userId: ids.general, companyId: OTHER_CO } });
            expect((await change(ids.admin, ids.general, "manager")).status).toBe(200);
            expect(await db.userCompany.count({ where: { userId: ids.general } })).toBe(2);
            expect((await change(ids.admin, ids.general, "manager", [CO, OTHER_CO])).status).toBe(400);
            expect((await change(ids.admin, ids.general, "manager", [])).status).toBe(400);
            expect((await change(ids.admin, ids.removed, "general")).status).toBe(409);
            expect((await change(ids.admin, "u-nobody", "general")).status).toBe(404);
        });
    });

    it("users can't remove themselves, and managers can't remove admins", async () => {
        expect((await as(app, ids.admin).post(`/users/${ids.admin}/remove`)).status).toBe(400);
        expect((await as(app, ids.manager).post(`/users/${ids.admin}/remove`)).status).toBe(403);
    });
});
