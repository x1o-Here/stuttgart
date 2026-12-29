"use client";

import { useParams } from "next/navigation";
import { isNotFound, LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { useAuth } from "@/contexts/auth-context";
import { useRunningChart } from "@/lib/data/running-charts";
import RunningChartForm from "../../components/running-chart-form";

export default function EditRunningChartPage() {
  const params = useParams<{ id: string }>();
  const { activeCompany } = useAuth();
  const { data: chart, error } = useRunningChart(
    activeCompany ?? "",
    params.id,
  );

  if (!chart && error && !isNotFound(error)) {
    return (
      <LoadError
        variant="page"
        what="this running chart"
        back={{ href: "/finances/running-charts", label: "running charts" }}
      />
    );
  }

  if (!chart && !error) {
    return (
      <div className="p-4 md:p-8">
        <LoadingState message="Loading running chart..." variant="skeleton" />
      </div>
    );
  }
  if (!chart) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
        This running chart could not be found.
      </div>
    );
  }
  return (
    <div className="contents">
      {/* key: a refetch doesn't reset what the user is typing */}
      <RunningChartForm key={chart.id} chart={chart} />
    </div>
  );
}
