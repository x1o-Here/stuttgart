/**
 * Running charts: one vehicle's trips, fuel and the driver's cash.
 *
 * Ledger (credit raises a balance, debit lowers it):
 *
 *   Each advance        credit the vehicle account      debit its from account
 *                                                       (default Petty Cash (Main))
 *   Each expense        credit its to account           debit the vehicle account
 *                       (default Vehicle Expenses)
 *   Each fuel (rupees)  credit the Fuel account         debit its from account
 *                                                       (default Petty Cash (Main))
 *   Leftover returned   credit the settlement account   debit the vehicle account
 *   Shortfall paid      credit the vehicle account      debit the settlement account
 *
 * The settlement account is picked on save (no default). So the vehicle
 * account always nets to zero. On the chart row, fromAccount is Petty Cash
 * (Main), the advances' default, and toAccount is the vehicle account. Fuel
 * never passes through the vehicle account, so it doesn't change the driver's balance.
 */
import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import {
    PETTY_CASH_ACCOUNT_NAME,
    PETTY_CASH_ACCOUNT_TYPE_NAME,
    PETTY_CASH_ACCOUNT_TYPE_SHORT_FORM,
    RUNNING_CHART_TAG,
    VEHICLE_ACCOUNT_TYPE_NAME,
    VEHICLE_EXPENSES_ACCOUNT_NAME,
    VEHICLE_EXPENSES_ACCOUNT_TYPE_NAME,
    VEHICLE_EXPENSES_ACCOUNT_TYPE_SHORT_FORM,
    VEHICLE_ACCOUNT_TYPE_SHORT_FORM,
    FUEL_ACCOUNT_NAME,
    vehicleAccountName,
} from "@stuttgart/shared/constants/client-account";
import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { chartStatus, tripStatus } from "@stuttgart/shared/running-charts/status";
import { computeChartTotals } from "@stuttgart/shared/running-charts/totals";
import type {
    AssignableChartDto,
    RunningChartDto,
    RunningChartFormDefaultsDto,
    RunningChartParsed,
    RunningChartSummaryDto,
    RunningChartTripDto,
} from "@stuttgart/shared/schemas/running-charts";
import { Prisma } from "../../generated/prisma/client.js";
import { PrismaService } from "../../infra/prisma/prisma.service.js";
import { audit, type Tx } from "../audit/audit.js";
import type { AuthUser } from "../auth/index.js";
import { post, unpost } from "../ledger/ledger.primitives.js";
import { systemAccountTypeId } from "../ledger/party-postings.js";

const FULL = {
    vehicle: { select: { name: true } },
    driver: { select: { name: true } },
    assistant: { select: { name: true } },
    fromAccount: { select: { name: true } },
    toAccount: { select: { name: true } },
    settlementAccount: { select: { name: true } },
    trips: { orderBy: { tripNo: "asc" }, include: { cashMemo: { select: { billNo: true } } } },
    fuel: { orderBy: { position: "asc" }, include: { fromAccount: { select: { name: true } } } },
    advances: { orderBy: { position: "asc" }, include: { fromAccount: { select: { name: true } } } },
    expenses: { orderBy: { position: "asc" }, include: { toAccount: { select: { name: true } } } },
} satisfies Prisma.RunningChartInclude;

type FullChart = Prisma.RunningChartGetPayload<{ include: typeof FULL }>;

@Injectable()
export class RunningChartsService {
    constructor(private readonly prisma: PrismaService) {}

    async list(companyId: string, vehicleId?: string): Promise<RunningChartSummaryDto[]> {
        const rows = await this.prisma.runningChart.findMany({
            where: { companyId, entityStatus: true, ...(vehicleId ? { vehicleId } : {}) },
            include: {
                vehicle: { select: { name: true } },
                driver: { select: { name: true } },
                trips: {
                    orderBy: { tripNo: "asc" },
                    select: { startMeter: true, endMeter: true, cashMemoId: true },
                },
                expenses: { select: { amount: true } },
            },
            orderBy: [{ startDate: "desc" }, { serialNo: "desc" }],
        });
        return rows.map((row) => {
            const totals = computeChartTotals({
                trips: row.trips,
                fuel: [],
                advances: [],
                expenses: row.expenses.map((e) => ({ amount: Number(e.amount) })),
            });
            return {
                id: row.id,
                serialNo: row.serialNo,
                startDate: row.startDate.toISOString(),
                vehicleId: row.vehicleId,
                vehicleName: row.vehicle.name,
                driverName: row.driver.name,
                tripCount: row.trips.length,
                status: chartStatus(row.trips),
                totalDistance: totals.totalDistance,
                totalExpenses: totals.totalExpenses,
            };
        });
    }

    /**
     * The vehicle's live charts that have trips a cash memo can take: draft
     * trips, plus (with `cashMemoId`) the trips already on that memo.
     */
    async assignable(companyId: string, vehicleId: string, cashMemoId?: string): Promise<AssignableChartDto[]> {
        const free = cashMemoId ? { OR: [{ cashMemoId: null }, { cashMemoId }] } : { cashMemoId: null };
        const rows = await this.prisma.runningChart.findMany({
            where: { companyId, vehicleId, entityStatus: true, trips: { some: free } },
            include: { trips: { orderBy: { tripNo: "asc" }, include: { cashMemo: { select: { billNo: true } } } } },
            orderBy: [{ startDate: "asc" }, { serialNo: "asc" }],
        });
        return rows.map((row) => ({
            id: row.id,
            serialNo: row.serialNo,
            startDate: iso(row.startDate),
            status: chartStatus(row.trips),
            trips: row.trips.filter((t) => !t.cashMemoId || t.cashMemoId === cashMemoId).map(tripDto),
        }));
    }

    async get(companyId: string, id: string): Promise<RunningChartDto> {
        return toDto(await this.findOrThrow(this.prisma, companyId, id));
    }

    formDefaults(companyId: string, user: AuthUser, vehicleId?: string): Promise<RunningChartFormDefaultsDto> {
        return this.prisma.$transaction(async (tx) => {
            const pettyCashAccountId = await this.pettyCashAccountId(tx, companyId, user);
            const vehicleExpensesAccountId = await this.vehicleExpensesAccountId(tx, companyId, user);
            const fuelAccountId = await this.fuelAccountId(tx, companyId, user);
            const fuelAccount = await tx.account.findUniqueOrThrow({ where: { id: fuelAccountId }, select: { name: true } });
            const vehicleAccountId = vehicleId
                ? await this.vehicleAccountId(tx, companyId, await this.vehicle(tx, companyId, vehicleId))
                : null;
            return {
                nextSerialNo: await this.nextSerial(tx, companyId),
                pettyCashAccountId,
                vehicleAccountId,
                vehicleExpensesAccountId,
                fuelAccountId,
                fuelAccountName: fuelAccount.name,
            };
        });
    }

    create(companyId: string, user: AuthUser, input: RunningChartParsed): Promise<RunningChartDto> {
        return this.withSerialCheck(companyId, input.serialNo, async (tx) => {
            const refs = await this.resolveRefs(tx, companyId, user, input);
            const chart = await tx.runningChart.create({
                data: { companyId, ...chartFields(input, refs), createdById: user.uid },
            });
            await tx.runningChartTrip.createMany({
                data: input.trips.map(({ id: _id, ...t }, i) => ({ chartId: chart.id, tripNo: i + 1, ...t })),
            });
            await this.writeLines(tx, chart.id, input, refs);
            await this.postEntries(tx, companyId, chart.id, input, refs);
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "create",
                description: `Running chart created: ${formatSequence(input.serialNo)} (${refs.vehicleName})`,
                entityId: chart.id,
            });
            return toDto(await this.findOrThrow(tx, companyId, chart.id));
        });
    }

    /** Replaces the chart's rows and re-posts its ledger entries. */
    update(companyId: string, user: AuthUser, id: string, input: RunningChartParsed): Promise<RunningChartDto> {
        return this.withSerialCheck(companyId, input.serialNo, async (tx) => {
            const before = await this.findOrThrow(tx, companyId, id);
            await this.unpostEntries(tx, companyId, before);
            const refs = await this.resolveRefs(tx, companyId, user, input);
            await tx.runningChart.update({
                where: { id },
                data: { ...chartFields(input, refs), updatedById: user.uid },
            });
            await this.syncTrips(tx, before, input);
            await Promise.all([
                tx.runningChartFuel.deleteMany({ where: { chartId: id } }),
                tx.runningChartAdvance.deleteMany({ where: { chartId: id } }),
                tx.runningChartExpense.deleteMany({ where: { chartId: id } }),
            ]);
            await this.writeLines(tx, id, input, refs);
            await this.postEntries(tx, companyId, id, input, refs);
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "update",
                description: `Running chart updated: ${formatSequence(input.serialNo)} (${refs.vehicleName})`,
                entityId: id,
            });
            return toDto(await this.findOrThrow(tx, companyId, id));
        });
    }

    /** Takes every entry back out of the ledger and hides the chart. */
    remove(companyId: string, user: AuthUser, id: string): Promise<{ id: string }> {
        return this.prisma.$transaction(async (tx) => {
            const chart = await this.findOrThrow(tx, companyId, id);
            const onMemo = chart.trips.find((t) => t.cashMemo);
            if (onMemo?.cashMemo) {
                throw new BadRequestException(
                    `Trip ${onMemo.tripNo} is on cash memo ${formatSequence(onMemo.cashMemo.billNo)}. Remove it from the memo before deleting this running chart.`,
                );
            }
            await this.unpostEntries(tx, companyId, chart);
            await tx.runningChart.update({ where: { id }, data: { entityStatus: false, updatedById: user.uid } });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "delete",
                description: `Running chart deleted: ${formatSequence(chart.serialNo)} (${chart.vehicle.name})`,
                entityId: id,
            });
            return { id };
        });
    }

    // ── ledger ───────────────────────────────────────────────────────────

    private async postEntries(tx: Tx, companyId: string, chartId: string, input: RunningChartParsed, refs: Refs) {
        const serial = formatSequence(input.serialNo);
        const tags = [RUNNING_CHART_TAG, serial];
        const advances = await tx.runningChartAdvance.findMany({ where: { chartId }, orderBy: { position: "asc" } });
        for (const advance of advances) {
            const row = await post(tx, {
                companyId,
                date: advance.date,
                amount: Number(advance.amount),
                description: `Running chart ${serial} – advance to ${refs.driverName} (${refs.vehicleName})`,
                voucherNo: numericVoucher(advance.voucherNo),
                creditAccountId: refs.vehicleAccountId,
                debitAccountId: advance.fromAccountId,
                vehicleId: input.vehicleId,
                tags,
            });
            await tx.runningChartAdvance.update({ where: { id: advance.id }, data: { transactionId: row.id } });
        }

        const fuel = await tx.runningChartFuel.findMany({ where: { chartId }, orderBy: { position: "asc" } });
        for (const f of fuel) {
            if (!(Number(f.rupees) > 0)) continue;
            const row = await post(tx, {
                companyId,
                date: f.date,
                amount: Number(f.rupees),
                description: `Running chart ${serial} – fuel ${Number(f.litres)} L (${refs.vehicleName})`,
                creditAccountId: refs.fuelAccountId as string,
                debitAccountId: f.fromAccountId,
                vehicleId: input.vehicleId,
                tags,
            });
            await tx.runningChartFuel.update({ where: { id: f.id }, data: { transactionId: row.id } });
        }

        const expenses = await tx.runningChartExpense.findMany({ where: { chartId }, orderBy: { position: "asc" } });
        for (const expense of expenses) {
            if (!(Number(expense.amount) > 0)) continue;
            const row = await post(tx, {
                companyId,
                date: expense.date,
                amount: Number(expense.amount),
                description: `Running chart ${serial} – ${expense.description} (${refs.vehicleName})`,
                creditAccountId: expense.toAccountId,
                debitAccountId: refs.vehicleAccountId,
                vehicleId: input.vehicleId,
                tags,
            });
            await tx.runningChartExpense.update({ where: { id: expense.id }, data: { transactionId: row.id } });
        }

        const { balance } = computeChartTotals(input);
        if (balance === 0 || !refs.settlementAccountId) return;
        const returned = balance > 0;
        const settlement = await post(tx, {
            companyId,
            date: settlementDate(input),
            amount: Math.abs(balance),
            description: returned
                ? `Running chart ${serial} – balance returned by ${refs.driverName} (${refs.vehicleName})`
                : `Running chart ${serial} – shortfall paid to ${refs.driverName} (${refs.vehicleName})`,
            creditAccountId: returned ? refs.settlementAccountId : refs.vehicleAccountId,
            debitAccountId: returned ? refs.vehicleAccountId : refs.settlementAccountId,
            vehicleId: input.vehicleId,
            tags,
        });
        await tx.runningChart.update({ where: { id: chartId }, data: { settlementTransactionId: settlement.id } });
    }

    private async unpostEntries(tx: Tx, companyId: string, chart: FullChart) {
        for (const f of chart.fuel) await unpost(tx, companyId, f.transactionId);
        for (const advance of chart.advances) await unpost(tx, companyId, advance.transactionId);
        for (const expense of chart.expenses) await unpost(tx, companyId, expense.transactionId);
        await unpost(tx, companyId, chart.settlementTransactionId);
    }

    // ── helpers ──────────────────────────────────────────────────────────

    /**
     * Saves the chart's trips without changing the IDs of the ones kept, so
     * cash memos keep pointing at them. A trip on a cash memo can't be removed.
     */
    private async syncTrips(tx: Tx, before: FullChart, input: RunningChartParsed) {
        const existing = new Map(before.trips.map((t) => [t.id, t]));
        for (const t of input.trips) {
            if (t.id && !existing.has(t.id)) throw new BadRequestException("A trip doesn't belong to this running chart.");
        }
        const kept = new Set(input.trips.map((t) => t.id).filter(Boolean));
        const removed = before.trips.filter((t) => !kept.has(t.id));
        const onMemo = removed.find((t) => t.cashMemo);
        if (onMemo?.cashMemo) {
            throw new BadRequestException(
                `Trip ${onMemo.tripNo} is on cash memo ${formatSequence(onMemo.cashMemo.billNo)}. Remove it from the memo first.`,
            );
        }
        if (removed.length) {
            await tx.runningChartTrip.deleteMany({ where: { id: { in: removed.map((t) => t.id) } } });
        }
        // Renumber in two steps so (chart, trip no) stays unique throughout.
        await tx.runningChartTrip.updateMany({ where: { chartId: before.id }, data: { tripNo: { multiply: -1 } } });
        for (const [i, { id, ...trip }] of input.trips.entries()) {
            if (id) await tx.runningChartTrip.update({ where: { id }, data: { ...trip, tripNo: i + 1 } });
            else await tx.runningChartTrip.create({ data: { ...trip, chartId: before.id, tripNo: i + 1 } });
        }
    }

    private async writeLines(tx: Tx, chartId: string, input: RunningChartParsed, refs: Refs) {
        await tx.runningChartFuel.createMany({
            data: input.fuel.map((f, position) => ({ chartId, position, ...f, fromAccountId: refs.fuelFrom[position] })),
        });
        await tx.runningChartAdvance.createMany({
            data: input.advances.map((a, position) => ({
                chartId,
                position,
                ...a,
                fromAccountId: refs.advanceFrom[position],
            })),
        });
        await tx.runningChartExpense.createMany({
            data: input.expenses.map((e, position) => ({
                chartId,
                position,
                ...e,
                fromAccountId: refs.vehicleAccountId,
                toAccountId: refs.expenseTo[position],
            })),
        });
    }

    private async resolveRefs(tx: Tx, companyId: string, user: AuthUser, input: RunningChartParsed): Promise<Refs> {
        const vehicle = await this.vehicle(tx, companyId, input.vehicleId);
        const driver = await this.employee(tx, companyId, input.driverId, "Driver");
        if (input.assistantId) await this.employee(tx, companyId, input.assistantId, "Assistant");
        const pettyCashAccountId = await this.pettyCashAccountId(tx, companyId, user);
        const vehicleAccountId = await this.vehicleAccountId(tx, companyId, vehicle);
        const advanceFrom = input.advances.map((a, i) => {
            const from = a.fromAccountId ?? pettyCashAccountId;
            if (from === vehicleAccountId) {
                throw new BadRequestException(`Advance ${i + 1} can't come from the vehicle's own account.`);
            }
            return from;
        });
        // The Fuel account is only needed (and created) when some fuel has rupees.
        const fuelAccountId = input.fuel.some((f) => (f.rupees ?? 0) > 0)
            ? await this.fuelAccountId(tx, companyId, user)
            : null;
        const fuelFrom = input.fuel.map((f, i) => {
            const from = f.fromAccountId ?? pettyCashAccountId;
            if (from === vehicleAccountId) {
                throw new BadRequestException(`Fuel row ${i + 1} can't be paid from the vehicle's own account.`);
            }
            if (fuelAccountId && from === fuelAccountId) {
                throw new BadRequestException(`Fuel row ${i + 1} can't be paid from the Fuel account itself.`);
            }
            return from;
        });
        const expensesDefault = input.expenses.some((e) => !e.toAccountId)
            ? await this.vehicleExpensesAccountId(tx, companyId, user)
            : null;
        const expenseTo = input.expenses.map((e, i) => {
            const to = e.toAccountId ?? (expensesDefault as string);
            if (to === vehicleAccountId) {
                throw new BadRequestException(`Expense ${i + 1} can't go to the vehicle's own account.`);
            }
            return to;
        });
        // Only a chart with a balance is settled; a stale pick is dropped.
        const settled = computeChartTotals(input).balance !== 0;
        const settlementAccountId = settled ? input.settlementAccountId : null;
        if (settled && !settlementAccountId) {
            throw new BadRequestException("Pick the account to settle the driver's balance with.");
        }
        if (settlementAccountId === vehicleAccountId) {
            throw new BadRequestException("The balance can't be settled to the vehicle's own account.");
        }
        const ids = new Set([...fuelFrom, ...advanceFrom, ...expenseTo, ...(settlementAccountId ? [settlementAccountId] : [])]);
        const found = await tx.account.count({ where: { id: { in: [...ids] }, companyId, entityStatus: true } });
        if (found !== ids.size) throw new BadRequestException("An account on this chart doesn't exist.");
        return {
            vehicleName: vehicle.name,
            driverName: driver.name,
            pettyCashAccountId,
            vehicleAccountId,
            settlementAccountId,
            fuelAccountId,
            fuelFrom,
            advanceFrom,
            expenseTo,
        };
    }

    private async vehicle(db: Tx, companyId: string, id: string) {
        const vehicle = await db.vehicle.findFirst({ where: { id, companyId, entityStatus: true } });
        if (!vehicle) throw new BadRequestException("Vehicle not found.");
        return vehicle;
    }

    private async employee(db: Tx, companyId: string, id: string, label: string) {
        const employee = await db.employee.findFirst({ where: { id, companyId, entityStatus: true } });
        if (!employee) throw new BadRequestException(`${label} not found.`);
        return employee;
    }

    /** The vehicle's own account, created if the vehicle predates vehicle accounts. */
    private async vehicleAccountId(tx: Tx, companyId: string, vehicle: { id: string; name: string }) {
        const existing = await tx.account.findFirst({ where: { vehicleId: vehicle.id }, select: { id: true } });
        if (existing) return existing.id;
        const accountTypeId = await systemAccountTypeId(
            tx,
            companyId,
            VEHICLE_ACCOUNT_TYPE_NAME,
            VEHICLE_ACCOUNT_TYPE_SHORT_FORM,
        );
        const created = await tx.account.create({
            data: { companyId, name: vehicleAccountName(vehicle.name), accountTypeId, vehicleId: vehicle.id },
            select: { id: true },
        });
        return created.id;
    }

    private pettyCashAccountId(tx: Tx, companyId: string, user: AuthUser) {
        return this.namedSystemAccountId(tx, companyId, user, {
            name: PETTY_CASH_ACCOUNT_NAME,
            typeName: PETTY_CASH_ACCOUNT_TYPE_NAME,
            typeShortForm: PETTY_CASH_ACCOUNT_TYPE_SHORT_FORM,
        });
    }

    private vehicleExpensesAccountId(tx: Tx, companyId: string, user: AuthUser) {
        return this.namedSystemAccountId(tx, companyId, user, {
            name: VEHICLE_EXPENSES_ACCOUNT_NAME,
            typeName: VEHICLE_EXPENSES_ACCOUNT_TYPE_NAME,
            typeShortForm: VEHICLE_EXPENSES_ACCOUNT_TYPE_SHORT_FORM,
        });
    }

    private fuelAccountId(tx: Tx, companyId: string, user: AuthUser) {
        return this.namedSystemAccountId(tx, companyId, user, {
            name: FUEL_ACCOUNT_NAME,
            typeName: VEHICLE_EXPENSES_ACCOUNT_TYPE_NAME,
            typeShortForm: VEHICLE_EXPENSES_ACCOUNT_TYPE_SHORT_FORM,
        });
    }

    /**
     * A company-wide account such as Petty Cash (Main). A live account with
     * that name (any type) is reused; otherwise it is created under its
     * system type. A per-company lock keeps two requests from creating it twice.
     */
    private async namedSystemAccountId(
        tx: Tx,
        companyId: string,
        user: AuthUser,
        account: { name: string; typeName: string; typeShortForm: string },
    ) {
        await tx.$queryRaw`SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtext(${`system-account:${companyId}:${account.name}`}))) AS l`;
        const existing = await tx.account.findFirst({
            where: {
                companyId,
                entityStatus: true,
                name: { equals: account.name, mode: "insensitive" },
                clientId: null,
                supplierId: null,
                vehicleId: null,
                employeeId: null,
            },
            orderBy: { createdAt: "asc" },
            select: { id: true },
        });
        if (existing) return existing.id;
        const accountTypeId = await systemAccountTypeId(tx, companyId, account.typeName, account.typeShortForm);
        const created = await tx.account.create({
            data: { companyId, name: account.name, accountTypeId },
            select: { id: true },
        });
        await audit(tx, {
            userId: user.uid,
            companyId,
            action: "create",
            description: `${account.name} account created`,
            entityId: created.id,
        });
        return created.id;
    }

    private async nextSerial(db: Tx | PrismaService, companyId: string) {
        const { _max } = await db.runningChart.aggregate({
            where: { companyId, entityStatus: true },
            _max: { serialNo: true },
        });
        return (_max.serialNo ?? 0) + 1;
    }

    /** Always look charts up by company as well as ID, so another company's ID can't be used. */
    private async findOrThrow(db: Tx | PrismaService, companyId: string, id: string): Promise<FullChart> {
        const chart = await db.runningChart.findFirst({ where: { id, companyId, entityStatus: true }, include: FULL });
        if (!chart) throw new NotFoundException("Running chart not found");
        return chart;
    }

    /** The partial unique index allows one live chart per serial per company. */
    private async withSerialCheck<T>(companyId: string, serialNo: number, work: (tx: Tx) => Promise<T>): Promise<T> {
        try {
            return await this.prisma.$transaction(work);
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
                const next = await this.nextSerial(this.prisma, companyId);
                throw new ConflictException(
                    `Serial ${formatSequence(serialNo)} is already used by another running chart. The next free serial is ${formatSequence(next)}.`,
                );
            }
            throw error;
        }
    }
}

type Refs = {
    vehicleName: string;
    driverName: string;
    pettyCashAccountId: string;
    vehicleAccountId: string;
    /** Credited with a leftover or debited for a shortfall; null when the balance is zero. */
    settlementAccountId: string | null;
    /** Where fuel is paid into; null when no fuel row has rupees. */
    fuelAccountId: string | null;
    /** Resolved from account of each fuel row, in input order. */
    fuelFrom: string[];
    /** Resolved from account of each advance, in input order. */
    advanceFrom: string[];
    /** Resolved to account of each expense, in input order. */
    expenseTo: string[];
};

function chartFields(input: RunningChartParsed, refs: Refs) {
    return {
        serialNo: input.serialNo,
        startDate: input.startDate,
        vehicleId: input.vehicleId,
        driverId: input.driverId,
        assistantId: input.assistantId,
        fromAccountId: refs.pettyCashAccountId,
        toAccountId: refs.vehicleAccountId,
        settlementAccountId: refs.settlementAccountId,
        fuelLossLitres: input.fuelLossLitres,
        fuelLossAmount: input.fuelLossAmount,
        settlementTransactionId: null,
    };
}

/** Voucher numbers on transactions are whole numbers; others stay on the chart only. */
function numericVoucher(voucherNo: string): number | null {
    return /^\d{1,9}$/.test(voucherNo.trim()) ? Number(voucherNo.trim()) : null;
}

/** The settlement is dated on the chart's last activity. */
function settlementDate(input: RunningChartParsed): Date {
    const dates = [input.startDate, ...input.trips.map((t) => t.date), ...input.advances.map((a) => a.date), ...input.expenses.map((e) => e.date)];
    return new Date(Math.max(...dates.map((d) => d.getTime())));
}

const iso = (d: Date) => d.toISOString();
const n = (v: Prisma.Decimal | null) => (v === null ? null : Number(v));

function toDto(chart: FullChart): RunningChartDto {
    return {
        id: chart.id,
        serialNo: chart.serialNo,
        startDate: iso(chart.startDate),
        vehicleId: chart.vehicleId,
        vehicleName: chart.vehicle.name,
        driverId: chart.driverId,
        driverName: chart.driver.name,
        assistantId: chart.assistantId,
        assistantName: chart.assistant?.name ?? null,
        pettyCashAccountId: chart.fromAccountId,
        pettyCashAccountName: chart.fromAccount.name,
        vehicleAccountId: chart.toAccountId,
        vehicleAccountName: chart.toAccount.name,
        settlementAccountId: chart.settlementAccountId,
        settlementAccountName: chart.settlementAccount?.name ?? null,
        fuelLossLitres: n(chart.fuelLossLitres),
        fuelLossAmount: n(chart.fuelLossAmount),
        status: chartStatus(chart.trips),
        trips: chart.trips.map(tripDto),
        fuel: chart.fuel.map((f) => ({
            date: iso(f.date),
            litres: Number(f.litres),
            rupees: n(f.rupees),
            meterReading: f.meterReading,
            fromAccountId: f.fromAccountId,
            fromAccountName: f.fromAccount.name,
        })),
        advances: chart.advances.map((a) => ({
            date: iso(a.date),
            voucherNo: a.voucherNo,
            amount: Number(a.amount),
            fromAccountId: a.fromAccountId,
            fromAccountName: a.fromAccount.name,
        })),
        expenses: chart.expenses.map((e) => ({
            date: iso(e.date),
            description: e.description,
            amount: Number(e.amount),
            isBata: e.isBata,
            toAccountId: e.toAccountId,
            toAccountName: e.toAccount.name,
        })),
        createdAt: iso(chart.createdAt),
    };
}

type TripRow = FullChart["trips"][number];

function tripDto(t: TripRow): RunningChartTripDto {
    return {
        id: t.id,
        tripNo: t.tripNo,
        date: iso(t.date),
        company: t.company,
        start: t.start,
        end: t.end,
        weightTons: n(t.weightTons),
        billNo: t.billNo,
        crnNo: t.crnNo,
        startMeter: t.startMeter,
        endMeter: t.endMeter,
        status: tripStatus(t),
        cashMemoId: t.cashMemoId,
        cashMemoBillNo: t.cashMemo?.billNo ?? null,
    };
}
