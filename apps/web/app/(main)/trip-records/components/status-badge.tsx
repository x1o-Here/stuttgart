import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import {
  CHART_STATUS_LABEL,
  type RunningChartStatus,
  type TripStatus as TripStatusValue,
} from "@stuttgart/shared/running-charts/status";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

const CHART_VARIANT = {
  draft: "neutral",
  partial: "warning",
  complete: "success",
} as const;

/** Not billed / Partly billed / Billed: how many of the record's trips are on cash memos. */
export function ChartStatusBadge({ status }: { status: RunningChartStatus }) {
  return (
    <Badge variant={CHART_VARIANT[status]}>{CHART_STATUS_LABEL[status]}</Badge>
  );
}

function TripStatusBadge({ status }: { status: TripStatusValue }) {
  return status === "assigned" ? (
    <Badge variant="success">Billed</Badge>
  ) : (
    <Badge variant="neutral">Not billed</Badge>
  );
}

/** Not billed, or Billed with a link to the cash memo it's on. */
export function TripStatus({
  trip,
}: {
  trip: {
    status: TripStatusValue;
    cashMemoId: string | null;
    cashMemoBillNo: number | null;
  };
}) {
  if (!trip.cashMemoId || trip.cashMemoBillNo === null) {
    return <TripStatusBadge status={trip.status} />;
  }
  return (
    <Link
      href={`/cash-memos/${trip.cashMemoId}`}
      className="inline-flex items-center gap-2 underline-offset-4 hover:underline"
    >
      <TripStatusBadge status={trip.status} />
      <span className="font-mono text-xs">
        {formatSequence(trip.cashMemoBillNo)}
      </span>
    </Link>
  );
}
