/** A trip is "assigned" while it's on a cash memo, "draft" otherwise. */
export type TripStatus = "draft" | "assigned";

/** Draft: no trip on a cash memo. Partial: some. Complete: all. */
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
  draft: "Draft",
  partial: "Partial",
  complete: "Complete",
};
