/**
 * Running charts through apps/server (API only). A chart's advances move
 * money from Petty Cash (Main) to the vehicle's account, and what the driver
 * didn't spend goes back; the server posts those entries.
 */
import type {
  RunningChartDto,
  RunningChartFormDefaultsDto,
  RunningChartInput,
  RunningChartSummaryDto,
} from "@stuttgart/shared/schemas/running-charts";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { dataChanged } from "../live";
import { finishParams, type OpenedDraft } from "../trip-record-drafts";

export type {
  RunningChartDto,
  RunningChartInput,
  RunningChartSummaryDto,
} from "@stuttgart/shared/schemas/running-charts";

const base = (companyId: string) => `/companies/${companyId}/running-charts`;

export const runningChartKeys = {
  list: (companyId: string, vehicleId?: string) =>
    ["running-charts", companyId, "list", vehicleId ?? "all"] as const,
  detail: (companyId: string, id: string) =>
    ["running-charts", companyId, "detail", id] as const,
};

/** Live charts, newest first; pass `vehicleId` for one vehicle's charts. */
export function useRunningCharts(companyId: string, vehicleId?: string) {
  return useQuery({
    queryKey: runningChartKeys.list(companyId, vehicleId),
    queryFn: async () => {
      const { data } = await api.get<RunningChartSummaryDto[]>(
        base(companyId),
        {
          params: vehicleId ? { vehicleId } : undefined,
        },
      );
      return data;
    },
    enabled: !!companyId,
  });
}

export function useRunningChart(companyId: string, id: string) {
  return useQuery({
    queryKey: runningChartKeys.detail(companyId, id),
    queryFn: async () => {
      const { data } = await api.get<RunningChartDto>(
        `${base(companyId)}/${id}`,
      );
      return data;
    },
    enabled: !!companyId && !!id,
  });
}

/** Next serial and default accounts; creates Petty Cash (Main) on first use. */
export async function runningChartFormDefaults(
  companyId: string,
  vehicleId?: string,
) {
  const { data } = await api.get<RunningChartFormDefaultsDto>(
    `${base(companyId)}/form-defaults`,
    { params: vehicleId ? { vehicleId } : undefined },
  );
  return data;
}

export async function createRunningChart(
  companyId: string,
  input: RunningChartInput,
  /** The draft this chart finishes; it's deleted as the chart is created. */
  draft?: OpenedDraft,
) {
  const { data } = await api.post<RunningChartDto>(
    base(companyId),
    input,
    finishParams(draft),
  );
  dataChanged();
  return data;
}

export async function updateRunningChart(
  companyId: string,
  id: string,
  input: RunningChartInput,
) {
  const { data } = await api.patch<RunningChartDto>(
    `${base(companyId)}/${id}`,
    input,
  );
  dataChanged();
  return data;
}

export async function deleteRunningChart(companyId: string, id: string) {
  await api.post(`${base(companyId)}/${id}/delete`);
  dataChanged();
}
