"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import {
  type RunningChartStatus,
  TRIP_RECORD_KIND_LABEL,
  type TripRecordKind,
  tripRecordLabel,
} from "@stuttgart/shared/running-charts/status";
import { ArrowUpRight, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { ApiError } from "@/lib/api-client";
import { deleteRunningChart } from "@/lib/data/running-charts";
import { deleteTripRecordDraft } from "@/lib/data/trip-record-drafts";
import { deleteTripSeries, tripRecordHref } from "@/lib/data/trip-series";
import { notifySuccess } from "@/lib/helpers/notify";

type RecordRef = { kind: TripRecordKind; id: string; serialNo: number };

/**
 * "Delete running chart 0012?" — hides the record; a running chart's ledger
 * entries are reversed too. Calls `onDeleted` once it's gone.
 */
export function DeleteTripRecordDialog({
  record,
  open,
  onOpenChange,
  onDeleted,
}: {
  record: RecordRef;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const { activeCompany } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const kind = TRIP_RECORD_KIND_LABEL[record.kind];
  const label = tripRecordLabel(record.kind, record.serialNo);
  const inText = kind.toLowerCase();

  async function handleDelete() {
    if (!activeCompany) return;
    try {
      setDeleting(true);
      setError("");
      const remove =
        record.kind === "chart" ? deleteRunningChart : deleteTripSeries;
      await remove(activeCompany, record.id);
      onOpenChange(false);
      onDeleted?.();
      notifySuccess(`${kind} deleted · ${formatSequence(record.serialNo)}`);
    } catch (deleteError) {
      console.error("Failed to delete trip record", deleteError);
      setError(
        deleteError instanceof ApiError
          ? deleteError.message
          : `Failed to delete the ${inText}.`,
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <ConfirmationDialog
      open={open}
      onOpenChange={(next) => {
        if (deleting) return;
        if (!next) setError("");
        onOpenChange(next);
      }}
      onConfirm={() => void handleDelete()}
      keepOpen
      pending={deleting}
      eyebrow={`Delete · ${label}`}
      lead="Delete"
      title={`${inText} ${formatSequence(record.serialNo)}?`}
      description={
        record.kind === "chart"
          ? "Its advances, expenses and settlement are taken back out of the ledger, and the chart is removed from the vehicle’s trips."
          : "Its trips are removed from their vehicles. Nothing in the accounts changes."
      }
      confirmLabel={deleting ? "Deleting…" : `Delete ${inText}`}
      cancelLabel="Keep it"
    >
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </ConfirmationDialog>
  );
}

/**
 * Row actions for a trip record in a list, laid out like the fleet table:
 * Edit, Delete, Open.
 */
export function TripRecordActions({
  record,
}: {
  record: RecordRef & { status: RunningChartStatus };
}) {
  const locked = record.status !== "draft";
  const [confirmDelete, setConfirmDelete] = useState(false);
  const label = tripRecordLabel(record.kind, record.serialNo);
  const href = tripRecordHref(record);

  return (
    // Dialogs portal out but React events still bubble: keep row clicks out.
    // biome-ignore lint/a11y/noStaticElementInteractions: event boundary only
    // biome-ignore lint/a11y/useKeyWithClickEvents: event boundary only
    <div
      className="flex items-center justify-end gap-0.5"
      onClick={(event) => event.stopPropagation()}
    >
      <Button
        asChild
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground hover:text-foreground"
      >
        <Link href={`${href}/edit`} aria-label={`Edit ${label}`}>
          <Pencil />
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${label}`}
        title={
          locked
            ? "Some trips are on cash memos; remove them from the memos first"
            : undefined
        }
        disabled={locked}
        className="text-muted-foreground hover:bg-danger-soft hover:text-destructive"
        onClick={() => setConfirmDelete(true)}
      >
        <Trash2 />
      </Button>
      <Link
        href={href}
        aria-label={`Open ${label}`}
        className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
      >
        <ArrowUpRight className="size-4" />
      </Link>
      <DeleteTripRecordDialog
        record={record}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
      />
    </div>
  );
}

/** Row actions for a draft: Delete, and Open to go on with it. */
export function DraftActions({
  draft,
  href,
}: {
  draft: { kind: TripRecordKind; id: string };
  href: string;
}) {
  const { activeCompany } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const kind = TRIP_RECORD_KIND_LABEL[draft.kind];

  async function handleDelete() {
    if (!activeCompany) return;
    try {
      setDeleting(true);
      setError("");
      await deleteTripRecordDraft(activeCompany, draft.id);
      setConfirming(false);
      notifySuccess(`Draft deleted · ${kind}`);
    } catch (deleteError) {
      console.error("Failed to delete the draft", deleteError);
      setError(
        deleteError instanceof ApiError
          ? deleteError.message
          : "Failed to delete the draft.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    // Dialogs portal out but React events still bubble: keep row clicks out.
    // biome-ignore lint/a11y/noStaticElementInteractions: event boundary only
    // biome-ignore lint/a11y/useKeyWithClickEvents: event boundary only
    <div
      className="flex items-center justify-end gap-0.5"
      onClick={(event) => event.stopPropagation()}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${kind.toLowerCase()} draft`}
        className="text-muted-foreground hover:bg-danger-soft hover:text-destructive"
        onClick={() => setConfirming(true)}
      >
        <Trash2 />
      </Button>
      <Link
        href={href}
        aria-label={`Open ${kind.toLowerCase()} draft`}
        className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
      >
        <ArrowUpRight className="size-4" />
      </Link>
      <ConfirmationDialog
        open={confirming}
        onOpenChange={(next) => {
          if (deleting) return;
          if (!next) setError("");
          setConfirming(next);
        }}
        onConfirm={() => void handleDelete()}
        keepOpen
        pending={deleting}
        eyebrow={`Delete · ${kind} draft`}
        lead="Delete"
        title="this draft?"
        description="Everything typed in it is lost. Nothing in the accounts changes. This can’t be undone."
        confirmLabel={deleting ? "Deleting…" : "Delete draft"}
        cancelLabel="Keep it"
      >
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </ConfirmationDialog>
    </div>
  );
}
