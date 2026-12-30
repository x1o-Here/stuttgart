"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { OpenDraft } from "../../trip-records/components/open-draft";
import RunningChartForm from "../components/running-chart-form";

function NewRunningChart() {
  const params = useSearchParams();
  const vehicleId = params.get("vehicle") ?? undefined;
  const draftId = params.get("draft");
  if (draftId) {
    return (
      <OpenDraft id={draftId} kind="chart">
        {(draft) => <RunningChartForm key={draft.id} draft={draft} />}
      </OpenDraft>
    );
  }
  return <RunningChartForm initialVehicleId={vehicleId} />;
}

export default function NewRunningChartPage() {
  return (
    <div className="contents">
      <Suspense>
        <NewRunningChart />
      </Suspense>
    </div>
  );
}
