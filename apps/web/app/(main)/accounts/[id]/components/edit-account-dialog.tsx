"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { isProtectedAccountType } from "@stuttgart/shared/constants/client-account";
import {
  type AccountUpdate,
  accountUpdateSchema,
} from "@stuttgart/shared/schemas/ledger";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import {
  RuledDialogFooter,
  RuledDialogHeader,
  RuledDialogSection,
  ruledDialogContentClass,
} from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { useAuth } from "@/contexts/auth-context";
import type { Account } from "@/hooks/use-accounts";
import { useGuardedDialog } from "@/hooks/use-guarded-dialog";
import { updateAccount } from "@/lib/data/ledger";
import { errorMessage } from "@/lib/helpers/error-message";
import { notifySuccess } from "@/lib/helpers/notify";
import { useLookupStore } from "@/stores/use-lookup-store";
import { AccountIdentityFields } from "../../components/account-identity-fields";

/** Renames an account created by hand, or moves it to another type. */
export function EditAccountDialog({ account }: { account: Account }) {
  const { activeCompany } = useAuth();
  const accountTypes = useLookupStore((s) => s.accountTypes);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const current: AccountUpdate = {
    name: account.name,
    accountType: account.accountType ?? "",
  };
  const form = useForm<AccountUpdate>({
    defaultValues: current,
    resolver: zodResolver(accountUpdateSchema),
  });
  const guard = useGuardedDialog({
    isDirty: form.formState.isDirty,
    busy: saving,
  });

  // The app's own types can't be moved into; the current one always shows.
  const typeNames = accountTypes
    .filter(
      (type) =>
        type.name === current.accountType || !isProtectedAccountType(type),
    )
    .map((type) => type.name);

  async function onSubmit(data: AccountUpdate) {
    if (!activeCompany) return;
    try {
      setSaving(true);
      setError("");
      await updateAccount(activeCompany, account.id, data);
      guard.setOpen(false);
      notifySuccess(`Account saved · ${data.name}`);
    } catch (err) {
      console.error("Failed to update account", err);
      setError(
        errorMessage(err, "Couldn’t save the account. Please try again."),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={guard.open}
      onOpenChange={(next) => {
        if (next) {
          setError("");
          form.reset(current);
        }
        guard.onOpenChange(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <Pencil />
          Edit account
        </Button>
      </DialogTrigger>
      <DialogContent
        {...guard.contentProps}
        className={ruledDialogContentClass}
      >
        <RuledDialogHeader
          eyebrow="Finance · Chart of accounts"
          lead="Edit"
          title="account."
          description="The new name and type also show on past transactions. The balance doesn’t change."
        />
        <Form {...form}>
          <form id="edit-account-form" onSubmit={form.handleSubmit(onSubmit)}>
            <RuledDialogSection label="01 / Identity">
              <AccountIdentityFields typeNames={typeNames} />
            </RuledDialogSection>
          </form>
        </Form>
        <RuledDialogFooter error={error}>
          <Button
            type="button"
            variant="ghost"
            onClick={guard.requestClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" form="edit-account-form" disabled={saving}>
            {saving ? "Saving…" : "Save account"}
          </Button>
        </RuledDialogFooter>
      </DialogContent>
      <ConfirmationDialog {...guard.confirm} />
    </Dialog>
  );
}
