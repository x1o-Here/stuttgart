import { runningChartInputSchema } from "@stuttgart/shared/schemas/running-charts";

describe("runningChartInputSchema settlement account", () => {
    const chart = (over: object) => ({
        serialNo: 1,
        startDate: "2026-11-01",
        vehicleId: "v",
        driverId: "d",
        trips: [{ date: "2026-11-01", start: "A", end: "B", startMeter: 0, endMeter: 10 }],
        advances: [{ date: "2026-11-01", amount: 1000 }],
        expenses: [{ date: "2026-11-01", description: "Tolls", amount: 400 }],
        ...over,
    });

    it("is required when there's a balance", () => {
        const res = runningChartInputSchema.safeParse(chart({}));
        expect(res.success).toBe(false);
        expect(res.error?.issues[0]).toMatchObject({ path: ["settlementAccountId"] });
        expect(runningChartInputSchema.safeParse(chart({ settlementAccountId: "" })).success).toBe(false);
        expect(runningChartInputSchema.parse(chart({ settlementAccountId: "acc" })).settlementAccountId).toBe("acc");
    });

    it("isn't needed when the balance is zero", () => {
        const parsed = runningChartInputSchema.parse(chart({ advances: [], expenses: [] }));
        expect(parsed.settlementAccountId).toBeNull();
    });
});
