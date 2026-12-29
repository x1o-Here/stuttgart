"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import RunningChartForm from "../components/running-chart-form";

function NewRunningChart() {
  const vehicleId = useSearchParams().get("vehicle") ?? undefined;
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
