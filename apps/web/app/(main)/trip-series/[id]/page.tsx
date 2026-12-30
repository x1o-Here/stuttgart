"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { tripDistance } from "@stuttgart/shared/running-charts/totals";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { isNotFound, LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useOrigin } from "@/hooks/use-origin";
import { useTripSeries } from "@/lib/data/trip-series";
import { formatDate } from "@/lib/helpers/format-date";
import { formatNumber } from "../../running-charts/components/chart-format";
import { DeleteTripRecordDialog } from "../../trip-records/components/record-actions";
import {
  RecordSection,
  RecordTable,
} from "../../trip-records/components/record-parts";
import {
  ChartStatusBadge,
  TripStatus,
} from "../../trip-records/components/status-badge";

const LIST = { href: "/finances/trip-records", label: "Trip records" };

export default function TripSeriesPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const origin = useOrigin();
  const { activeCompany } = useAuth();
  const { data: series, error } = useTripSeries(activeCompany ?? "", params.id);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!series && error && !isNotFound(error)) {
    return (
      <LoadError
        variant="page"
        what="this trip series"
        back={{ ...LIST, label: "trip records" }}
      />
    );
  }

  if (!series && !error) {
    return (
      <div className="p-4 md:p-8">
        <LoadingState message="Loading trip series..." variant="skeleton" />
      </div>
    );
  }

  if (!series) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        <span className="eyebrow">Not found</span>
        <p className="heading text-2xl">
          <span className="text-muted-foreground">This trip series</span> could
          not be found.
        </p>
      </div>
    );
  }

  const locked = series.status !== "draft";
  return (
    <div className="page">
      <PageHeader
        back={origin}
        eyebrow="Trip record"
        lead="Trip series"
        title={
          <span className="font-mono">{formatSequence(series.serialNo)}</span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            {formatDate(series.date)}
            <ChartStatusBadge status={series.status} />
          </span>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/trip-series/${series.id}/edit`}>
                <Pencil />
                Edit
              </Link>
            </Button>
            <Button
              variant="outline"
              disabled={locked}
              title={
                locked
                  ? "Some trips are on cash memos; remove them from the memos first"
                  : undefined
              }
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 />
              Delete
            </Button>
          </>
        }
      />
      <DeleteTripRecordDialog
        record={{ ...series, kind: "series" }}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        onDeleted={() => router.push(origin.href)}
      />

      <RecordSection label="Trips">
        <RecordTable
          head={[
            "Trip",
            "Date",
            "Vehicle",
            "Driver",
            "Company",
            "Start",
            "End",
            "Weight (t)",
            "Bill no",
            "CRN no",
            "Start meter",
            "End meter",
            "Km",
            "Status",
          ]}
          numeric={[7, 10, 11, 12]}
          rows={series.trips.map((t) => [
            t.tripNo,
            formatDate(t.date),
            <Link
              key="vehicle"
              href={`/fleet/${t.vehicleId}`}
              className="font-mono underline-offset-4 hover:underline"
            >
              {t.vehicleName}
            </Link>,
            t.driverName ?? "–",
            t.company || "–",
            t.start,
            t.end,
            t.weightTons === null ? "–" : formatNumber(t.weightTons, 3),
            t.billNo || "–",
            t.crnNo || "–",
            t.startMeter ?? "–",
            t.endMeter ?? "–",
            tripDistance(t) ?? "–",
            <TripStatus key="status" trip={t} />,
          ])}
        />
      </RecordSection>
    </div>
  );
}
