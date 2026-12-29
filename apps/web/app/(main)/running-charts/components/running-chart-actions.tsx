"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import type { RunningChartStatus } from "@stuttgart/shared/running-charts/status";
import { ArrowUpRight, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { ApiError } from "@/lib/api-client";
import { deleteRunningChart } from "@/lib/data/running-charts";
import { notifySuccess } from "@/lib/helpers/notify";

type ChartRef = { id: string; serialNo: number };

/**
 * "Delete running chart 0012?" — reverses the chart's ledger entries and
 * hides it. Calls `onDeleted` once it's gone.
 */
export function DeleteRunningChartDialog({
  chart,
  open,
  onOpenChange,
  onDeleted,
}: {
  chart: ChartRef;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const { activeCompany } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const serial = formatSequence(chart.serialNo);

  async function handleDelete() {
    if (!activeCompany) return;
    try {
      setDeleting(true);
      setError("");
      await deleteRunningChart(activeCompany, chart.id);
      onOpenChange(false);
      onDeleted?.();
      notifySuccess(`Running chart deleted · ${serial}`);
    } catch (deleteError) {
      console.error("Failed to delete running chart", deleteError);
      setError(
        deleteError instanceof ApiError
          ? deleteError.message
          : "Failed to delete the running chart.",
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
      eyebrow={`Delete · Running chart ${serial}`}
      lead="Delete"
      title={`running chart ${serial}?`}
      description="Its advances, expenses and settlement are taken back out of the ledger, and the chart is removed from the vehicle's trips."
      confirmLabel={deleting ? "Deleting…" : "Delete running chart"}
      cancelLabel="Keep it"
    >
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </ConfirmationDialog>
  );
}

/**
 * Row actions for a running chart in a list, laid out like the fleet table:
 * Edit, Delete, Open.
 */
export function RunningChartActions({
  chart,
}: {
  chart: ChartRef & { status?: RunningChartStatus };
}) {
  const locked = chart.status !== undefined && chart.status !== "draft";
  const [confirmDelete, setConfirmDelete] = useState(false);
  const serial = formatSequence(chart.serialNo);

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
        <Link
          href={`/running-charts/${chart.id}/edit`}
          aria-label={`Edit running chart ${serial}`}
        >
          <Pencil />
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete running chart ${serial}`}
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
        href={`/running-charts/${chart.id}`}
        aria-label={`Open running chart ${serial}`}
        className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
      >
        <ArrowUpRight className="size-4" />
      </Link>
      <DeleteRunningChartDialog
        chart={chart}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
      />
    </div>
  );
}
