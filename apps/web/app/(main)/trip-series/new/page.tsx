"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { OpenDraft } from "../../trip-records/components/open-draft";
import TripSeriesForm from "../components/trip-series-form";

function NewTripSeries() {
  const params = useSearchParams();
  const vehicleId = params.get("vehicle") ?? undefined;
  const draftId = params.get("draft");
  if (draftId) {
    return (
      <OpenDraft id={draftId} kind="series">
        {(draft) => <TripSeriesForm key={draft.id} draft={draft} />}
      </OpenDraft>
    );
  }
  return <TripSeriesForm initialVehicleId={vehicleId} />;
}

export default function NewTripSeriesPage() {
  return (
    <div className="contents">
      <Suspense>
        <NewTripSeries />
      </Suspense>
    </div>
  );
}
