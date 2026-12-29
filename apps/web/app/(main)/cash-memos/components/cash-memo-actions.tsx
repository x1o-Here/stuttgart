"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import type { CashMemoStatus } from "@stuttgart/shared/schemas/cash-memos";
import { ArrowUpRight, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { ApiError } from "@/lib/api-client";
import { deleteCashMemo } from "@/lib/data/cash-memos";
import { notifySuccess } from "@/lib/helpers/notify";

type MemoRef = { id: string; billNo: number; status?: CashMemoStatus };

/** "Delete cash memo 0012?" — its trips go back to draft. */
export function DeleteCashMemoDialog({
  memo,
  open,
  onOpenChange,
  onDeleted,
}: {
  memo: MemoRef;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const { activeCompany } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const billNo = formatSequence(memo.billNo);

  async function handleDelete() {
    if (!activeCompany) return;
    try {
      setDeleting(true);
      setError("");
      await deleteCashMemo(activeCompany, memo.id);
      onOpenChange(false);
      onDeleted?.();
      notifySuccess(`Cash memo deleted · ${billNo}`);
    } catch (deleteError) {
      console.error("Failed to delete cash memo", deleteError);
      setError(
        deleteError instanceof ApiError
          ? deleteError.message
          : "Failed to delete the cash memo.",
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
      eyebrow={`Delete · Cash memo ${billNo}`}
      lead="Delete"
      title={`cash memo ${billNo}?`}
      description="Its trips go back to draft on their running charts, so they can be put on another memo."
      confirmLabel={deleting ? "Deleting…" : "Delete cash memo"}
      cancelLabel="Keep it"
    >
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </ConfirmationDialog>
  );
}

/** Row actions for a cash memo, laid out like the fleet table: Edit, Delete, Open. */
export function CashMemoActions({ memo }: { memo: MemoRef }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** An invoiced memo can't be edited or deleted. */
  const locked = memo.status === "invoiced";
  const billNo = formatSequence(memo.billNo);

  return (
    // Dialogs portal out but React events still bubble: keep row clicks out.
    // biome-ignore lint/a11y/noStaticElementInteractions: event boundary only
    // biome-ignore lint/a11y/useKeyWithClickEvents: event boundary only
    <div
      className="flex items-center justify-end gap-0.5"
      onClick={(event) => event.stopPropagation()}
    >
      {locked ? (
        <Button
          variant="ghost"
          size="icon-sm"
          disabled
          title="On an invoice; delete the invoice to change this memo"
          aria-label={`Edit cash memo ${billNo}`}
        >
          <Pencil />
        </Button>
      ) : (
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:text-foreground"
        >
          <Link
            href={`/cash-memos/${memo.id}/edit`}
            aria-label={`Edit cash memo ${billNo}`}
          >
            <Pencil />
          </Link>
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete cash memo ${billNo}`}
        disabled={locked}
        title={
          locked
            ? "On an invoice; delete the invoice to change this memo"
            : undefined
        }
        className="text-muted-foreground hover:bg-danger-soft hover:text-destructive"
        onClick={() => setConfirmDelete(true)}
      >
        <Trash2 />
      </Button>
      <Link
        href={`/cash-memos/${memo.id}`}
        aria-label={`Open cash memo ${billNo}`}
        className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
      >
        <ArrowUpRight className="size-4" />
      </Link>
      <DeleteCashMemoDialog
        memo={memo}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
      />
    </div>
  );
}
