"use client";

import type { TripRecordKind } from "@stuttgart/shared/running-charts/status";
import { isNotFound, LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { useAuth } from "@/contexts/auth-context";
import {
  type TripRecordDraftDto,
  useTripRecordDraft,
} from "@/lib/data/trip-record-drafts";

/** Loads a draft for its form, or says why it can't be opened. */
export function OpenDraft<K extends TripRecordKind>({
  id,
  kind,
  children,
}: {
  id: string;
  kind: K;
  children: (
    draft: Extract<TripRecordDraftDto, { kind: K }>,
  ) => React.ReactNode;
}) {
  const { activeCompany } = useAuth();
  const { data: draft, error } = useTripRecordDraft(activeCompany ?? "", id);

  if (draft?.kind === kind) {
    return children(draft as Extract<TripRecordDraftDto, { kind: K }>);
  }
  if (!draft && !error) {
    return (
      <div className="p-4 md:p-8">
        <LoadingState message="Loading draft..." variant="skeleton" />
      </div>
    );
  }
  if (!draft && !isNotFound(error)) {
    return (
      <LoadError
        variant="page"
        what="this draft"
        back={{ href: "/finances/trip-records", label: "trip records" }}
      />
    );
  }
  return (
    <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
      This draft has been finished or deleted.
    </div>
  );
}
