"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Edit2, MoreHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import {
  RuledDialogFooter,
  RuledDialogHeader,
  ruledDialogContentClass,
} from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FieldGroup } from "@/components/ui/field";
import { useAuth } from "@/contexts/auth-context";
import { useGuardedDialog } from "@/hooks/use-guarded-dialog";
import { correctTransaction, deleteTransaction } from "@/lib/data/ledger";
import { errorMessage } from "@/lib/helpers/error-message";
import { lkr, notifySuccess } from "@/lib/helpers/notify";
import { hasRestrictedTags } from "@/lib/helpers/transaction-tags";
import type { Transaction } from "./columns";
import {
  TransactionFormSections,
  type TransactionFormValues,
  transactionFormSchema,
  useTransactionSummary,
} from "./transaction-form-fields";

interface TransactionActionsProps {
  transaction: Transaction;
}

export function TransactionActions({ transaction }: TransactionActionsProps) {
  const [openDropdown, setOpenDropdown] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editError, setEditError] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const [confirmDelete, setConfirmDelete] = useState(false);
  const { user, activeCompany } = useAuth();

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: {
      date: transaction.date || new Date(),
      description: transaction.description || "",
      department: transaction.department || "",
      vehicle: transaction.vehicle || "",
      voucherNo: transaction.voucher || 0,
      creditingAccount: transaction.creditingAccountId || "",
      debitingAccount: transaction.debitingAccountId || "",
      amount: transaction.amount || 0,
    },
    mode: "onSubmit",
  });

  const summary = useTransactionSummary({ form });
  const edit = useGuardedDialog({
    isDirty: form.formState.isDirty,
    busy: isSubmitting,
  });

  async function onSubmit(data: TransactionFormValues) {
    try {
      setIsSubmitting(true);
      setEditError("");
      await correctTransaction({ activeCompany, data, transaction, user });

      edit.setOpen(false);
      setOpenDropdown(false);
      notifySuccess(`Transaction corrected · ${lkr(data.amount)}`);
    } catch (err) {
      console.error("Failed to edit transaction:", err);
      setEditError(
        errorMessage(err, "Couldn’t save the correction. Please try again."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete() {
    if (isDeleting) return;

    try {
      setIsDeleting(true);
      setDeleteError("");
      await deleteTransaction({ activeCompany, transaction, user });

      setOpenDropdown(false);
      setConfirmDelete(false);
      notifySuccess(`Transaction deleted · ${lkr(transaction.amount || 0)}`);
    } catch (err) {
      console.error("Failed to delete transaction:", err);
      setDeleteError(
        errorMessage(err, "Couldn’t delete the transaction. Please try again."),
      );
    } finally {
      setIsDeleting(false);
    }
  }

  if (hasRestrictedTags(transaction.tags)) {
    return null;
  }

  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "LKR",
  }).format(transaction.amount || 0);

  return (
    <>
      <DropdownMenu open={openDropdown} onOpenChange={setOpenDropdown}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Transaction actions"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() => {
              form.reset({
                date: transaction.date || new Date(),
                description: transaction.description || "",
                department: transaction.department || "",
                vehicle: transaction.vehicle || "",
                voucherNo: transaction.voucher || 0,
                creditingAccount: transaction.creditingAccountId || "",
                debitingAccount: transaction.debitingAccountId || "",
                amount: transaction.amount || 0,
              });
              setEditError("");
              edit.setOpen(true);
              setOpenDropdown(false);
            }}
          >
            <Edit2 />
            Edit transaction
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            disabled={isDeleting}
            onClick={() => {
              setOpenDropdown(false);
              setDeleteError("");
              setConfirmDelete(true);
            }}
          >
            <Trash2 />
            Delete transaction
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={edit.open} onOpenChange={edit.onOpenChange}>
        <DialogContent
          {...edit.contentProps}
          className={ruledDialogContentClass}
        >
          <RuledDialogHeader
            eyebrow={`Correction · V/No ${transaction.voucher ?? "–"}`}
            lead="Edit"
            title="transaction."
            description="Saving reverses the original entry and records the corrected one, so the ledger keeps a full history."
          />
          <form
            id="edit-transaction-form"
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <FieldGroup className="gap-0">
              <TransactionFormSections form={form} />
            </FieldGroup>
          </form>
          <RuledDialogFooter
            summary={summary ?? "Choose both accounts and an amount"}
            error={editError}
          >
            <Button
              type="button"
              variant="ghost"
              onClick={edit.requestClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-transaction-form"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Saving…" : "Save correction"}
            </Button>
          </RuledDialogFooter>
        </DialogContent>
        <ConfirmationDialog {...edit.confirm} />
      </Dialog>

      <ConfirmationDialog
        open={confirmDelete}
        onOpenChange={(next) => {
          if (!isDeleting) setConfirmDelete(next);
        }}
        onConfirm={handleDelete}
        pending={isDeleting}
        keepOpen
        error={deleteError}
        eyebrow={`Delete · ${formatted}`}
        lead="Delete"
        title="this transaction?"
        description={`"${transaction.description || "Untitled"}" will be reversed on both accounts and marked as deleted. It stays in the ledger history.`}
        confirmLabel={isDeleting ? "Deleting…" : "Delete transaction"}
        cancelLabel="Keep it"
      />
    </>
  );
}
