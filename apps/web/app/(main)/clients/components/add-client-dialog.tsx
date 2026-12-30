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
import { Form } from "@/components/ui/form";
import { useAuth } from "@/contexts/auth-context";
import { keepOpenOnOutsideClick } from "@/hooks/use-guarded-dialog";
import { useCreateClient } from "@/lib/data/clients";
import { errorMessage } from "@/lib/helpers/error-message";
import { createdHref, notifySuccess } from "@/lib/helpers/notify";
import {
  ClientFormSections,
  type ClientFormValues,
  clientFormSchema,
} from "./client-form-fields";

type Props = {
  /** Fills in the name (typed in a client picker). */
  initialName?: string;
  /**
   * With these, the dialog has no button of its own: it's open as soon as it's
   * mounted, and hands the new client back instead of linking to it.
   */
  onClose?: () => void;
  onCreated?: (client: { id: string; name: string }) => void;
};

export default function AddClientDialog({
  initialName = "",
  onClose,
  onCreated,
}: Props) {
  const [open, setOpenState] = useState(!!onClose);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    if (!next) onClose?.();
  };
  const [confirmClose, setConfirmClose] = useState(false);
  const [error, setError] = useState("");
  const { user, activeCompany } = useAuth();
  const createClient = useCreateClient(activeCompany);
  const isSubmitting = createClient.isPending;

  const form = useForm<ClientFormValues>({
    defaultValues: {
      name: initialName,
      address: "",
      vatNo: "",
      contactNo: "",
    },
    resolver: zodResolver(clientFormSchema),
    mode: "onSubmit",
  });

  async function onSubmit(data: ClientFormValues) {
    if (!activeCompany || !user) return;

    try {
      setError("");
      const created = await createClient.mutateAsync(data);
      form.reset();
      setOpen(false);
      const name = data.name.trim();
      const id = (created as { id?: string } | undefined)?.id;
      if (onCreated && id) {
        onCreated({ id, name });
        notifySuccess(`Client created · ${name}`);
      } else {
        notifySuccess(
          `Client created · ${name}`,
          createdHref("/clients", created),
        );
      }
    } catch (err) {
      console.error("Failed to add client", err);
      setError(
        errorMessage(err, "Couldn’t create the client. Please try again."),
      );
    }
  }

  function handleCancel() {
    if (isSubmitting) return;
    if (form.formState.isDirty) {
      setConfirmClose(true);
    } else {
      form.reset();
      setOpen(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setError("");
          setOpen(true);
          return;
        }
        handleCancel();
      }}
    >
      <Form {...form}>
        {onClose ? null : (
          <DialogTrigger asChild>
            <Button>
              <Plus />
              New client
            </Button>
          </DialogTrigger>
        )}
        <DialogContent
          {...keepOpenOnOutsideClick}
          className={ruledDialogContentClass}
        >
          <RuledDialogHeader
            eyebrow="Finance · Receivables"
            lead="New"
            title="client."
            description="Also opens a matching client account in the chart of accounts."
          />
          <form id="add-client-form" onSubmit={form.handleSubmit(onSubmit)}>
            <ClientFormSections form={form} />
          </form>
          <RuledDialogFooter
            error={error}
            summary={
              form.watch("name")?.trim()
                ? `Opens client and account “${form.watch("name").trim()}”`
                : "Name the client to continue"
            }
          >
            <Button
              type="button"
              variant="ghost"
              onClick={handleCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="add-client-form"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Creating…" : "Create client"}
            </Button>
          </RuledDialogFooter>
        </DialogContent>

        <ConfirmationDialog
          open={confirmClose}
          onOpenChange={setConfirmClose}
          onConfirm={() => {
            form.reset();
            setConfirmClose(false);
            setOpen(false);
          }}
        />
      </Form>
    </Dialog>
  );
}
