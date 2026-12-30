import { roundMoney } from "../invoices/money.js";

/** Meters may be missing on a trip series' trips. */
type Meters = { startMeter: number | null; endMeter: number | null };

type Totals = {
  trips: Meters[];
  fuel: { litres: number }[];
  advances: { amount: number }[];
  expenses: { amount: number }[];
};

export type RunningChartTotals = {
  /** Last trip's end meter − first trip's start meter. */
  totalDistance: number;
  totalFuel: number;
  /** null when there's no distance to divide by. */
  litresPerKm: number | null;
  totalAdvances: number;
  totalExpenses: number;
  /**
   * Advances − expenses. Positive: returned from the vehicle account to the
   * chart's settlement account. Negative: paid from it to the vehicle account.
   */
  balance: number;
};

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Totals for a running chart; shared by the form and the server so both agree. */
export function computeChartTotals(chart: Totals): RunningChartTotals {
  const first = chart.trips[0];
  const last = chart.trips[chart.trips.length - 1];
  const totalDistance = first && last ? Math.max(0, num(last.endMeter) - num(first.startMeter)) : 0;
  const totalFuel = Math.round(chart.fuel.reduce((s, f) => s + num(f.litres), 0) * 100) / 100;
  const totalAdvances = roundMoney(chart.advances.reduce((s, a) => s + num(a.amount), 0));
  const totalExpenses = roundMoney(chart.expenses.reduce((s, e) => s + num(e.amount), 0));
  return {
    totalDistance,
    totalFuel,
    litresPerKm: totalDistance > 0 ? Math.round((totalFuel / totalDistance) * 1000) / 1000 : null,
    totalAdvances,
    totalExpenses,
    balance: roundMoney(totalAdvances - totalExpenses),
  };
}

/** Distance of one trip; null when its meters weren't recorded. */
export function tripDistance(trip: Meters): number | null {
  if (trip.startMeter === null || trip.endMeter === null) return null;
  return Math.max(0, num(trip.endMeter) - num(trip.startMeter));
}
