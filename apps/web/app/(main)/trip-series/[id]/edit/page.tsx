"use client";

import { useParams } from "next/navigation";
import { isNotFound, LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { useAuth } from "@/contexts/auth-context";
import { useTripSeries } from "@/lib/data/trip-series";
import TripSeriesForm from "../../components/trip-series-form";

export default function EditTripSeriesPage() {
  const params = useParams<{ id: string }>();
  const { activeCompany } = useAuth();
  const { data: series, error } = useTripSeries(activeCompany ?? "", params.id);

  if (!series && error && !isNotFound(error)) {
    return (
      <LoadError
        variant="page"
        what="this trip series"
        back={{ href: "/finances/trip-records", label: "trip records" }}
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
      <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
        This trip series could not be found.
      </div>
    );
  }
  return (
    <div className="contents">
      {/* key: a refetch doesn't reset what the user is typing */}
      <TripSeriesForm key={series.id} series={series} />
    </div>
  );
}
