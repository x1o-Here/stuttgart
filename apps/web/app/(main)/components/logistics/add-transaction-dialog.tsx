"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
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
import { addTransaction, nextVoucherNo } from "@/lib/data/ledger";
import { errorMessage } from "@/lib/helpers/error-message";
import { lkr, notifyError, notifySuccess } from "@/lib/helpers/notify";
import {
  type TransactionFormInput,
  TransactionFormSections,
  type TransactionFormValues,
  transactionFormSchema,
  useTransactionSummary,
} from "./transaction-form-fields";

const blankTransaction = (): TransactionFormInput => ({
  date: new Date(),
  description: "",
  creditingAccount: "",
  debitingAccount: "",
  amount: null,
  department: "",
  voucherNo: null,
  vehicle: "",
});

export function AddTransactionDialog() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const { user, activeCompany } = useAuth();

  const form = useForm<TransactionFormInput, unknown, TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: blankTransaction(),
    mode: "onSubmit",
  });
  const guard = useGuardedDialog({
    isDirty: form.formState.isDirty,
    busy: isSubmitting,
    onDiscard: () => {
      form.reset(blankTransaction());
      setError("");
    },
  });

  // Each new transaction starts with the next voucher number.
  useEffect(() => {
    if (!guard.open || !activeCompany) return;
    let cancelled = false;
    nextVoucherNo(activeCompany)
      .then((next) => {
        // Keep a number typed in the meantime.
        if (cancelled || next === null) return;
        if (form.getValues("voucherNo") !== null) return;
        form.resetField("voucherNo", { defaultValue: next });
      })
      .catch((loadError) => {
        console.error("Failed to load the next voucher number", loadError);
        if (cancelled) return;
        notifyError(
          "Couldn’t load the next voucher number. Type it in, or leave it empty.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [guard.open, activeCompany, form]);

  async function onSubmit(data: TransactionFormValues) {
    try {
      setIsSubmitting(true);
      setError("");
      await addTransaction({ activeCompany, data, user });

      form.reset(blankTransaction());
      guard.setOpen(false);
      notifySuccess(`Transaction saved · ${lkr(data.amount)}`);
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
          New transaction
        </Button>
      </DialogTrigger>

      <DialogContent
        {...guard.contentProps}
        className={ruledDialogContentClass}
      >
        <RuledDialogHeader
          eyebrow="Finance · Ledger"
          lead="New"
          title="transaction."
          description="Moves money from one account to another and updates both balances."
        />
        <form
          id="add-transaction-form"
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
        >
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
            {isSubmitting ? "Saving…" : "Save transaction"}
          </Button>
        </RuledDialogFooter>
      </DialogContent>
      <ConfirmationDialog {...guard.confirm} />
    </Dialog>
  );
}
