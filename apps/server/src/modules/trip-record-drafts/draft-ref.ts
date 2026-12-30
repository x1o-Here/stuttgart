/** Creating a running chart or trip series from a draft. */
import { ConflictException } from "@nestjs/common";
import type { TripRecordKind } from "@stuttgart/shared/running-charts/status";
import type { Tx } from "../audit/audit.js";

export type DraftRef = { id: string; version: number };

/** From `?draftId=&draftVersion=`; undefined when the record isn't made from a draft. */
export function draftRef(id?: string, version?: string): DraftRef | undefined {
    return id ? { id, version: Number.parseInt(version ?? "", 10) || 0 } : undefined;
}

/**
 * Deletes the draft in the transaction that creates its record, so one draft
 * can't become two records and a failed save leaves the draft in place.
 */
export async function finishDraft(tx: Tx, companyId: string, kind: TripRecordKind, draft: DraftRef) {
    const { count } = await tx.tripRecordDraft.deleteMany({ where: { ...draft, companyId, kind } });
    if (count === 0) throw new ConflictException(DRAFT_CHANGED);
}

export const DRAFT_CHANGED =
    "Someone else has changed, finished or deleted this draft since you opened it. Open it again from Trip records.";
