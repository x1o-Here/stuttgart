"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { deleteInvoice } from "@/lib/data/ledger";
import { errorMessage } from "@/lib/helpers/error-message";
import { notifySuccess } from "@/lib/helpers/notify";

type DeleteInvoiceDialogProps = {
  clientId: string;
  invoiceId: string;
  taxInvoiceNo: string;
  disabled?: boolean;
  /** Invoices with payments can't be deleted; delete the payments first. */
  hasPayments?: boolean;
};

export default function DeleteInvoiceDialog({
  clientId,
  invoiceId,
  taxInvoiceNo,
  disabled = false,
  hasPayments = false,
}: DeleteInvoiceDialogProps) {
  const router = useRouter();
  const { activeCompany, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    if (!activeCompany || !user) return;

    try {
      setDeleting(true);
      setError("");
      await deleteInvoice({
        activeCompany,
        clientId,
        invoiceId,
        taxInvoiceNo,
        user,
      });
      setOpen(false);
      router.push(`/clients/${clientId}`);
      notifySuccess(`Invoice deleted · ${taxInvoiceNo || invoiceId}`);
    } catch (err) {
      console.error("Failed to delete invoice", err);
      setError(
        errorMessage(err, "Couldn’t delete the invoice. Please try again."),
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
        setError("");
        setOpen(next);
      }}
      trigger={
        <Button
          variant="outline"
          disabled={disabled || hasPayments}
          title={
            hasPayments ? "Delete this invoice’s payments first." : undefined
          }
        >
          <Trash2 />
          Delete
        </Button>
      }
      eyebrow={`Delete · ${taxInvoiceNo || invoiceId}`}
      lead="Delete"
      title="this invoice?"
      description="The invoice and its account entry are deleted, and any cash memos on it go back to draft. Its number can then be used on another invoice. This can’t be undone."
      confirmLabel={deleting ? "Deleting…" : "Delete invoice"}
      cancelLabel="Keep it"
      pending={deleting}
      keepOpen
      error={error}
      onConfirm={() => void handleDelete()}
    />
  );
}
