import { computeChartTotals, tripDistance } from '@stuttgart/shared/running-charts/totals';
import { runningChartInputSchema } from '@stuttgart/shared/schemas/running-charts';

describe('running chart totals', () => {
  const trips = [
    { startMeter: 1000, endMeter: 1120 },
    { startMeter: 1150, endMeter: 1300 },
  ];

  it('measures distance from the first start meter to the last end meter', () => {
    const t = computeChartTotals({ trips, fuel: [{ litres: 40 }, { litres: 20.5 }], advances: [], expenses: [] });
    expect(t.totalDistance).toBe(300);
    expect(t.totalFuel).toBe(60.5);
    expect(t.litresPerKm).toBe(0.202);
    expect(tripDistance(trips[1])).toBe(150);
  });

  it('balances advances against expenses', () => {
    const base = { trips, fuel: [] };
    expect(computeChartTotals({ ...base, advances: [{ amount: 10000 }, { amount: 5000 }], expenses: [{ amount: 12000 }] }))
      .toMatchObject({ totalAdvances: 15000, totalExpenses: 12000, balance: 3000 });
    expect(computeChartTotals({ ...base, advances: [{ amount: 1000 }], expenses: [{ amount: 1500.25 }] }).balance).toBe(-500.25);
  });

  it('has no litres per km without distance', () => {
    expect(computeChartTotals({ trips: [], fuel: [{ litres: 5 }], advances: [], expenses: [] }).litresPerKm).toBeNull();
  });

  it('rejects serials over 4 digits and meters that run backwards', () => {
    const trip = { date: '2026-11-01', company: 'ACME', start: 'Colombo', end: 'Kandy', startMeter: 10, endMeter: 5 };
    const result = runningChartInputSchema.safeParse({
      serialNo: 10000,
      startDate: '2026-11-01',
      vehicleId: 'v',
      driverId: 'd',
      trips: [trip],
    });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((i) => i.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['serialNo', 'trips.0.endMeter']));
  });
});
