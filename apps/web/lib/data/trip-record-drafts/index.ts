/**
 * Unfinished running charts and trip series through apps/server (API only).
 * A draft is the form as typed: no serial number is taken and nothing is
 * posted. Creating the record with `draft` set deletes the draft.
 */
import type {
  TripRecordDraftDto,
  TripRecordDraftInput,
  TripRecordDraftSummaryDto,
} from "@stuttgart/shared/schemas/trip-record-drafts";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { dataChanged } from "../live";

export type {
  ChartDraft,
  SeriesDraft,
  TripRecordDraftDto,
  TripRecordDraftInput,
} from "@stuttgart/shared/schemas/trip-record-drafts";

/** The draft a form was opened from, at the version it was opened. */
export type OpenedDraft = { id: string; version: number };

const base = (companyId: string) =>
  `/companies/${companyId}/trip-record-drafts`;

/** Query for creating a record out of a draft. */
export const finishParams = (draft?: OpenedDraft) =>
  draft
    ? { params: { draftId: draft.id, draftVersion: draft.version } }
    : undefined;

/** The company's drafts, last saved first; with `vehicleId`, those naming that vehicle. */
export function useTripRecordDrafts(companyId: string, vehicleId?: string) {
  return useQuery({
    queryKey: ["trip-record-drafts", companyId, "list", vehicleId ?? "all"],
    queryFn: async () => {
      const { data } = await api.get<TripRecordDraftSummaryDto[]>(
        base(companyId),
        { params: vehicleId ? { vehicleId } : undefined },
      );
      return data;
    },
    enabled: !!companyId,
  });
}

export function useTripRecordDraft(companyId: string, id: string) {
  return useQuery({
    queryKey: ["trip-record-drafts", companyId, "detail", id],
    queryFn: async () => {
      const { data } = await api.get<TripRecordDraftDto>(
        `${base(companyId)}/${id}`,
      );
      return data;
    },
    enabled: !!companyId && !!id,
    // The form starts from this once, so it must never start from an old copy.
    gcTime: 0,
  });
}

/** Saves over `draft`, or as a new draft when there is none. */
export async function saveTripRecordDraft(
  companyId: string,
  input: TripRecordDraftInput,
  draft?: OpenedDraft,
) {
  const { data } = draft
    ? await api.patch<TripRecordDraftDto>(`${base(companyId)}/${draft.id}`, {
        ...input,
        version: draft.version,
      })
    : await api.post<TripRecordDraftDto>(base(companyId), input);
  dataChanged();
  return data;
}

export async function deleteTripRecordDraft(companyId: string, id: string) {
  await api.post(`${base(companyId)}/${id}/delete`);
  dataChanged();
}
