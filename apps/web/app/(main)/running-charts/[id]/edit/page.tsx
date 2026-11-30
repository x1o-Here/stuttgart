"use client";

import { useParams } from "next/navigation";
import { LoadingState } from "@/components/shared/loading-state";
import { useAuth } from "@/contexts/auth-context";
import { useRunningChart } from "@/lib/data/running-charts";
import RunningChartForm from "../../components/running-chart-form";

export default function EditRunningChartPage() {
  const params = useParams<{ id: string }>();
  const { activeCompany } = useAuth();
  const { data: chart, isLoading } = useRunningChart(
    activeCompany ?? "",
    params.id,
  );

  if (isLoading || !activeCompany) {
    return (
      <div className="h-full bg-card p-4 md:p-6">
        <LoadingState message="Loading running chart..." variant="skeleton" />
      </div>
    );
  }
  if (!chart) {
    return (
      <div className="flex h-full items-center justify-center bg-card p-6 text-sm text-muted-foreground">
        This running chart could not be found.
      </div>
    );
  }
  return (
    <div className="h-full overflow-y-auto bg-card font-sans">
      {/* key: a refetch doesn't reset what the user is typing */}
      <RunningChartForm key={chart.id} chart={chart} />
    </div>
  );
}
