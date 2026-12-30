import { formatSequence } from "../invoices/invoice-number.js";

/** A trip is "assigned" while it's on a cash memo, "draft" otherwise. Shown as Billed and Not billed. */
export type TripStatus = "draft" | "assigned";

/** Draft: no trip on a cash memo. Partial: some. Complete: all. An unfinished record is a separate thing: see trip-record-drafts. */
export type RunningChartStatus = "draft" | "partial" | "complete";

export function tripStatus(trip: { cashMemoId: string | null }): TripStatus {
  return trip.cashMemoId ? "assigned" : "draft";
}

export function chartStatus(trips: { cashMemoId: string | null }[]): RunningChartStatus {
  const assigned = trips.filter((t) => t.cashMemoId).length;
  if (assigned === 0) return "draft";
  return assigned === trips.length ? "complete" : "partial";
}

export const CHART_STATUS_LABEL: Record<RunningChartStatus, string> = {
  draft: "Not billed",
  partial: "Partly billed",
  complete: "Billed",
};

/** A trip record is either a running chart or a trip series; each kind has its own numbers. */
export type TripRecordKind = "chart" | "series";

export const TRIP_RECORD_KIND_LABEL: Record<TripRecordKind, string> = {
  chart: "Running chart",
  series: "Trip series",
};

/** "Running chart 0012". The kind always goes with the number, since both kinds can have a 0012. */
export function tripRecordLabel(kind: TripRecordKind, serialNo: number): string {
  return `${TRIP_RECORD_KIND_LABEL[kind]} ${formatSequence(serialNo)}`;
}
