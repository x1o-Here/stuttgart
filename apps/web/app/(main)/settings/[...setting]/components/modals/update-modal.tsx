"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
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
import { useAuth } from "@/contexts/auth-context";
import { useGuardedDialog } from "@/hooks/use-guarded-dialog";
import { errorMessage } from "@/lib/helpers/error-message";
import { notifySuccess } from "@/lib/helpers/notify";
import { type CollectionKey, useLookupStore } from "@/stores/use-lookup-store";
import { type FormSchema, formSchema } from "./create-modal";
import { LookupFormFields } from "./lookup-form-fields";

/** Records point at the entry, so a new name shows on old ones as well. */
const RENAME_NOTE: Record<string, string> = {
  "Account Type": "A new name also appears on accounts that already use it.",
  Department: "A new name also appears on past transactions.",
  "Supplier Type": "A new name also appears on suppliers that already use it.",
  "Employee Role": "A new name also appears on employees who have this role.",
};

interface UpdateModalProps {
  entityLabel: string;
  initialData: { id: string; name: string; shortForm: string };
}

export default function UpdateModal({
  entityLabel,
  initialData,
}: UpdateModalProps) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { user, activeCompany } = useAuth();
  const updateItem = useLookupStore((s) => s.updateItem);

  const label = entityLabel.toLowerCase();
  const collectionKey: CollectionKey =
    label === "account type"
      ? "account-types"
      : label === "supplier type"
        ? "supplier-types"
        : label === "employee role"
          ? "employee-roles"
          : "departments";

  const form = useForm<FormSchema>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: initialData.name,
      shortForm: initialData.shortForm,
    },
  });
  const guard = useGuardedDialog({
    isDirty: form.formState.isDirty,
    busy: isSubmitting,
    open,
    onOpenChange: setOpen,
  });

  useEffect(() => {
    if (open) {
      setError("");
      form.reset({
        name: initialData.name,
        shortForm: initialData.shortForm,
      });
    }
  }, [open, initialData]);

  async function onSubmit(data: FormSchema) {
    if (!activeCompany || !user || isSubmitting) return;

    const nextShortForm = data.shortForm ?? "";
    if (
      data.name === initialData.name &&
      nextShortForm === (initialData.shortForm ?? "")
    ) {
      setOpen(false);
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");
      await updateItem(activeCompany, user.uid, collectionKey, initialData.id, {
        name: data.name,
        shortForm: nextShortForm,
      });
      form.reset();
      setOpen(false);
      notifySuccess(`${entityLabel} saved · ${data.name.trim()}`);
    } catch (err) {
      console.error(`Failed to update ${entityLabel}`, err);
      setError(
        errorMessage(
          err,
          `Couldn’t save the ${entityLabel.toLowerCase()}. Please try again.`,
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const lower = entityLabel.toLowerCase();

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Edit ${initialData.name}`}
          className="text-muted-foreground hover:text-foreground"
        >
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent
        {...guard.contentProps}
        className={`${ruledDialogContentClass} sm:max-w-lg`}
      >
        <RuledDialogHeader
          eyebrow={`Settings · ${initialData.name}`}
          lead="Edit"
          title={`${lower}.`}
          description={RENAME_NOTE[entityLabel]}
        />
        <form
          id={`update-form-${initialData.id}`}
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <LookupFormFields
            form={form}
            entityLabel={entityLabel}
            idPrefix={`update-${initialData.id}`}
          />
        </form>
        <RuledDialogFooter
          error={error}
          summary={
            form.formState.isDirty ? "Unsaved changes" : "No changes yet"
          }
        >
          <Button
            type="button"
            variant="ghost"
            disabled={isSubmitting}
            onClick={guard.requestClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={`update-form-${initialData.id}`}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Saving…" : "Save changes"}
          </Button>
        </RuledDialogFooter>
      </DialogContent>
      <ConfirmationDialog {...guard.confirm} />
    </Dialog>
  );
}
