"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import {
  RuledDialogFooter,
  RuledDialogHeader,
  ruledDialogContentClass,
} from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { useAuth } from "@/contexts/auth-context";
import { useGuardedDialog } from "@/hooks/use-guarded-dialog";
import { addTransaction } from "@/lib/data/ledger";
import { errorMessage } from "@/lib/helpers/error-message";
import { lkr, notifySuccess } from "@/lib/helpers/notify";
import {
  TransactionFormSections,
  type TransactionFormValues,
  transactionFormSchema,
  useTransactionSummary,
} from "./transaction-form-fields";

export function AddTransactionDialog() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const { user, activeCompany } = useAuth();

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: {
      date: new Date(),
      description: "",
      creditingAccount: "",
      debitingAccount: "",
      amount: 0,
      department: "",
      voucherNo: 0,
      vehicle: "",
    },
    mode: "onSubmit",
  });
  const guard = useGuardedDialog({
    isDirty: form.formState.isDirty,
    busy: isSubmitting,
    onDiscard: () => {
      form.reset();
      setError("");
    },
  });

  async function onSubmit(data: TransactionFormValues) {
    try {
      setIsSubmitting(true);
      setError("");
      await addTransaction({ activeCompany, data, user });

      form.reset();
      guard.setOpen(false);
      notifySuccess(`Transaction recorded · ${lkr(data.amount)}`);
    } catch (err) {
      console.error("Transaction failed:", err);
      setError(
        errorMessage(err, "Couldn’t record the transaction. Please try again."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const summary = useTransactionSummary({ form });

  return (
    <Dialog open={guard.open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          Record transaction
        </Button>
      </DialogTrigger>

      <DialogContent
        {...guard.contentProps}
        className={ruledDialogContentClass}
      >
        <RuledDialogHeader
          eyebrow="New entry · Ledger"
          lead="Record a"
          title="transaction."
          description="Moves money from one account to another and updates both balances."
        />
        <form id="add-transaction-form" onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup className="gap-0">
            <TransactionFormSections form={form} />
          </FieldGroup>
        </form>
        <RuledDialogFooter
          summary={summary ?? "Choose both accounts and an amount"}
          error={error}
        >
          <Button
            type="button"
            variant="ghost"
            onClick={guard.requestClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="add-transaction-form"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Recording…" : "Record transaction"}
          </Button>
        </RuledDialogFooter>
      </DialogContent>
      <ConfirmationDialog {...guard.confirm} />
    </Dialog>
  );
}
