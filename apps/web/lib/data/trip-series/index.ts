/**
 * Trip series through apps/server (API only): trips recorded without a running
 * chart. They post nothing to the accounts.
 */
import type {
  RunningChartStatus,
  TripRecordKind,
} from "@stuttgart/shared/running-charts/status";
import type {
  TripSeriesDto,
  TripSeriesFormDefaultsDto,
  TripSeriesInput,
  TripSeriesSummaryDto,
} from "@stuttgart/shared/schemas/trip-series";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { api } from "@/lib/api-client";
import { dataChanged } from "../live";
import { useRunningCharts } from "../running-charts";
import {
  finishParams,
  type OpenedDraft,
  useTripRecordDrafts,
} from "../trip-record-drafts";

export type {
  TripSeriesDto,
  TripSeriesInput,
  TripSeriesSummaryDto,
} from "@stuttgart/shared/schemas/trip-series";

const base = (companyId: string) => `/companies/${companyId}/trip-series`;

export const tripSeriesKeys = {
  list: (companyId: string, vehicleId?: string) =>
    ["trip-series", companyId, "list", vehicleId ?? "all"] as const,
  detail: (companyId: string, id: string) =>
    ["trip-series", companyId, "detail", id] as const,
};

/** Live trip series, newest first; with `vehicleId`, those with a trip of that vehicle. */
export function useTripSeriesList(companyId: string, vehicleId?: string) {
  return useQuery({
    queryKey: tripSeriesKeys.list(companyId, vehicleId),
    queryFn: async () => {
      const { data } = await api.get<TripSeriesSummaryDto[]>(base(companyId), {
        params: vehicleId ? { vehicleId } : undefined,
      });
      return data;
    },
    enabled: !!companyId,
  });
}

export function useTripSeries(companyId: string, id: string) {
  return useQuery({
    queryKey: tripSeriesKeys.detail(companyId, id),
    queryFn: async () => {
      const { data } = await api.get<TripSeriesDto>(`${base(companyId)}/${id}`);
      return data;
    },
    enabled: !!companyId && !!id,
  });
}

export async function tripSeriesFormDefaults(companyId: string) {
  const { data } = await api.get<TripSeriesFormDefaultsDto>(
    `${base(companyId)}/form-defaults`,
  );
  return data;
}

export async function createTripSeries(
  companyId: string,
  input: TripSeriesInput,
  /** The draft this series finishes; it's deleted as the series is created. */
  draft?: OpenedDraft,
) {
  const { data } = await api.post<TripSeriesDto>(
    base(companyId),
    input,
    finishParams(draft),
  );
  dataChanged();
  return data;
}

export async function updateTripSeries(
  companyId: string,
  id: string,
  input: TripSeriesInput,
) {
  const { data } = await api.patch<TripSeriesDto>(
    `${base(companyId)}/${id}`,
    input,
  );
  dataChanged();
  return data;
}

export async function deleteTripSeries(companyId: string, id: string) {
  await api.post(`${base(companyId)}/${id}/delete`);
  dataChanged();
}

/** A running chart, a trip series or a draft of either, as one row of a list. */
export type TripRecordRow = {
  kind: TripRecordKind;
  id: string;
  /** null on a draft that hasn't been numbered by hand. */
  serialNo: number | null;
  date: string;
  vehicleNames: string[];
  driverNames: string[];
  tripCount: number;
  totalDistance: number | null;
  /** null on a trip series, which has no costs, and on a draft. */
  totalExpenses: number | null;
  /** "unfinished" is a draft: nothing is posted or billable yet. */
  status: RunningChartStatus | "unfinished";
  /** Who last saved a draft. */
  savedBy?: string | null;
};

export const tripRecordHref = (record: { kind: TripRecordKind; id: string }) =>
  `/${record.kind === "chart" ? "running-charts" : "trip-series"}/${record.id}`;

/** The form a draft is finished in. */
export const draftHref = (draft: { kind: TripRecordKind; id: string }) =>
  `/${draft.kind === "chart" ? "running-charts" : "trip-series"}/new?draft=${draft.id}`;

/** Drafts, last saved first, then running charts and trip series, newest first. */
export function useTripRecords(companyId: string, vehicleId?: string) {
  const charts = useRunningCharts(companyId, vehicleId);
  const series = useTripSeriesList(companyId, vehicleId);
  const drafts = useTripRecordDrafts(companyId, vehicleId);
  const data = useMemo(() => {
    if (!charts.data || !series.data || !drafts.data) return undefined;
    const rows: TripRecordRow[] = [
      ...charts.data.map((c) => ({
        kind: "chart" as const,
        id: c.id,
        serialNo: c.serialNo,
        date: c.startDate,
        vehicleNames: [c.vehicleName],
        driverNames: [c.driverName],
        tripCount: c.tripCount,
        totalDistance: c.totalDistance,
        totalExpenses: c.totalExpenses,
        status: c.status,
      })),
      ...series.data.map((s) => ({
        kind: "series" as const,
        ...s,
        totalExpenses: null,
      })),
    ];
    rows.sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        a.kind.localeCompare(b.kind) ||
        (b.serialNo ?? 0) - (a.serialNo ?? 0),
    );
    const unfinished = drafts.data.map(
      (d): TripRecordRow => ({
        kind: d.kind,
        id: d.id,
        serialNo: d.serialNo,
        date: d.date,
        vehicleNames: d.vehicleNames,
        driverNames: d.driverNames,
        tripCount: d.tripCount,
        totalDistance: null,
        totalExpenses: null,
        status: "unfinished",
        savedBy: d.updatedByName,
      }),
    );
    return [...unfinished, ...rows];
  }, [charts.data, series.data, drafts.data]);
  return {
    data,
    isLoading: charts.isLoading || series.isLoading || drafts.isLoading,
    error: charts.error ?? series.error ?? drafts.error,
  };
}
