"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import z from "zod";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import {
  RuledDialogFooter,
  RuledDialogHeader,
  ruledDialogContentClass,
} from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { useGuardedDialog } from "@/hooks/use-guarded-dialog";
import { isSystemAccountTypeName } from "@/lib/constants/client-account";
import { errorMessage } from "@/lib/helpers/error-message";
import { notifySuccess } from "@/lib/helpers/notify";
import { LookupFormFields } from "./lookup-form-fields";

export const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  shortForm: z.string().optional(),
});

export type FormSchema = z.infer<typeof formSchema>;

interface CreateModalProps {
  entityLabel: string;
  onCreate?: (data: { name: string; shortForm?: string }) => Promise<void>;
  /**
   * Controlled mode (opened from a select's "Create new …" item): no
   * trigger button is rendered.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Called with the new entry's name after it is created. */
  onCreated?: (name: string) => void;
}

export default function CreateModal({
  entityLabel,
  onCreate,
  open: controlledOpen,
  onOpenChange,
  onCreated,
}: CreateModalProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  const formId = useId();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const isAccountType = entityLabel.toLowerCase() === "account type";

  const form = useForm<FormSchema>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      shortForm: "",
    },
  });
  const guard = useGuardedDialog({
    isDirty: form.formState.isDirty,
    busy: isSubmitting,
    open,
    onOpenChange: setOpen,
    onDiscard: () => {
      form.reset();
      setFormError("");
    },
  });

  async function onSubmit(data: FormSchema) {
    if (isAccountType && isSystemAccountTypeName(data.name)) {
      setFormError(
        `The "${data.name.trim()}" account type is system-managed and cannot be created manually.`,
      );
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError("");
      await onCreate?.({
        name: data.name,
        shortForm: data.shortForm,
      });
      form.reset();
      setOpen(false);
      onCreated?.(data.name.trim());
      notifySuccess(`${entityLabel} created · ${data.name.trim()}`);
    } catch (error) {
      console.error(`Failed to create ${entityLabel}`, error);
      setFormError(
        errorMessage(
          error,
          `Couldn’t create the ${entityLabel.toLowerCase()}. Please try again.`,
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const lower = entityLabel.toLowerCase();
  const watchedName = form.watch("name")?.trim();

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      {isControlled ? null : (
        <DialogTrigger asChild>
          <Button>
            <Plus />
            New {lower}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent
        {...guard.contentProps}
        className={`${ruledDialogContentClass} sm:max-w-lg`}
      >
        <RuledDialogHeader
          eyebrow={`Settings · ${entityLabel}s`}
          lead="New"
          title={`${lower}.`}
          description={`New ${lower}s appear in the pickers across the app straight away.`}
        />
        <form
          id={formId}
          onSubmit={(event) => {
            // Opened inside another form's dialog: don't submit that form too.
            event.stopPropagation();
            void form.handleSubmit(onSubmit)(event);
          }}
        >
          <LookupFormFields
            form={form}
            entityLabel={entityLabel}
            idPrefix="create"
            formError={formError}
            onEdit={() => {
              if (formError) setFormError("");
            }}
          />
        </form>
        <RuledDialogFooter
          summary={watchedName ? `Adds “${watchedName}”` : `Name the ${lower}`}
        >
          <Button
            type="button"
            variant="ghost"
            disabled={isSubmitting}
            onClick={guard.requestClose}
          >
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting}>
            {isSubmitting ? "Creating…" : `Create ${lower}`}
          </Button>
        </RuledDialogFooter>
      </DialogContent>
      <ConfirmationDialog {...guard.confirm} />
    </Dialog>
  );
}
