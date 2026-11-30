import {
  CHART_STATUS_LABEL,
  type RunningChartStatus,
  type TripStatus,
} from "@stuttgart/shared/running-charts/status";
import { Badge } from "@/components/ui/badge";

const CHART_VARIANT = {
  draft: "neutral",
  partial: "warning",
  complete: "success",
} as const;

/** Draft / Partial / Complete: how many of the chart's trips are on cash memos. */
export function ChartStatusBadge({ status }: { status: RunningChartStatus }) {
  return (
    <Badge variant={CHART_VARIANT[status]}>{CHART_STATUS_LABEL[status]}</Badge>
  );
}

/** Draft, or Assigned while the trip is on a cash memo. */
export function TripStatusBadge({ status }: { status: TripStatus }) {
  return status === "assigned" ? (
    <Badge variant="brand">Assigned</Badge>
  ) : (
    <Badge variant="neutral">Draft</Badge>
  );
}
