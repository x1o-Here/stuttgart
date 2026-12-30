/**
 * Cash memos through apps/server (API only). A memo groups trips for one customer and vehicle; a trip can be on only one memo.
 */
import type {
  CashMemoDto,
  CashMemoFormDefaultsDto,
  CashMemoInput,
  CashMemoSummaryDto,
} from "@stuttgart/shared/schemas/cash-memos";
import type { AssignableTripRecordDto } from "@stuttgart/shared/schemas/running-charts";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { dataChanged } from "../live";

export type {
  CashMemoDto,
  CashMemoInput,
  CashMemoSummaryDto,
} from "@stuttgart/shared/schemas/cash-memos";
export type { AssignableTripRecordDto } from "@stuttgart/shared/schemas/running-charts";

const base = (companyId: string) => `/companies/${companyId}/cash-memos`;

export const cashMemoKeys = {
  list: (companyId: string, filter: CashMemoFilter = {}) =>
    [
      "cash-memos",
      companyId,
      "list",
      filter.clientId ?? "",
      filter.status ?? "",
    ] as const,
  detail: (companyId: string, id: string) =>
    ["cash-memos", companyId, "detail", id] as const,
  assignable: (companyId: string, vehicleId: string, cashMemoId?: string) =>
    ["trips", companyId, "assignable", vehicleId, cashMemoId ?? ""] as const,
};

export type CashMemoFilter = {
  clientId?: string;
  /** "draft": not on an invoice yet. */
  status?: "draft" | "invoiced";
};

/** Live cash memos, newest first, optionally one client's or one status's. */
export function useCashMemos(companyId: string, filter: CashMemoFilter = {}) {
  return useQuery({
    queryKey: cashMemoKeys.list(companyId, filter),
    queryFn: async () => {
      const { data } = await api.get<CashMemoSummaryDto[]>(base(companyId), {
        params: filter,
      });
      return data;
    },
    enabled: !!companyId,
  });
}

export async function fetchCashMemo(companyId: string, id: string) {
  const { data } = await api.get<CashMemoDto>(`${base(companyId)}/${id}`);
  return data;
}

export function useCashMemo(companyId: string, id: string) {
  return useQuery({
    queryKey: cashMemoKeys.detail(companyId, id),
    queryFn: async () => {
      const { data } = await api.get<CashMemoDto>(`${base(companyId)}/${id}`);
      return data;
    },
    enabled: !!companyId && !!id,
  });
}

/**
 * The trip records that still have draft trips of this vehicle, each with
 * those trips (plus, when editing, the trips already on `cashMemoId`).
 */
export function useAssignableTrips(
  companyId: string,
  vehicleId: string,
  cashMemoId?: string,
) {
  return useQuery({
    queryKey: cashMemoKeys.assignable(companyId, vehicleId, cashMemoId),
    queryFn: async () => {
      const { data } = await api.get<AssignableTripRecordDto[]>(
        `/companies/${companyId}/trips/assignable`,
        { params: { vehicleId, ...(cashMemoId ? { cashMemoId } : {}) } },
      );
      return data;
    },
    enabled: !!companyId && !!vehicleId,
    // A trip may have just been added in another tab.
    refetchOnWindowFocus: "always",
  });
}

export async function cashMemoFormDefaults(companyId: string) {
  const { data } = await api.get<CashMemoFormDefaultsDto>(
    `${base(companyId)}/form-defaults`,
  );
  return data;
}

export async function createCashMemo(companyId: string, input: CashMemoInput) {
  const { data } = await api.post<CashMemoDto>(base(companyId), input);
  dataChanged();
  return data;
}

export async function updateCashMemo(
  companyId: string,
  id: string,
  input: CashMemoInput,
) {
  const { data } = await api.patch<CashMemoDto>(
    `${base(companyId)}/${id}`,
    input,
  );
  dataChanged();
  return data;
}

export async function deleteCashMemo(companyId: string, id: string) {
  await api.post(`${base(companyId)}/${id}/delete`);
  dataChanged();
}
