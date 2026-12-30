"use client";

import { LockKeyhole, LockKeyholeOpen } from "lucide-react";
import { useState } from "react";
import {
  RuledDialogFooter,
  RuledDialogHeader,
  ruledDialogContentClass,
} from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/auth-context";
import { keepOpenOnOutsideClick } from "@/hooks/use-guarded-dialog";
import {
  type InvoiceChangeAccessDto,
  requestInvoiceChange,
} from "@/lib/data/invoice-changes";
import { errorMessage } from "@/lib/helpers/error-message";
import { formatDateTime } from "@/lib/helpers/format-date";
import { notifySuccess } from "@/lib/helpers/notify";

type InvoiceLockNoticeProps = {
  invoiceId: string;
  taxInvoiceNo: string;
  /** Undefined while loading. */
  access: InvoiceChangeAccessDto | undefined;
  failed: boolean;
};

function AskDialog({
  invoiceId,
  taxInvoiceNo,
  again,
}: {
  invoiceId: string;
  taxInvoiceNo: string;
  again: boolean;
}) {
  const { activeCompany } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    if (!activeCompany || !reason.trim()) return;
    try {
      setSaving(true);
      setError("");
      await requestInvoiceChange(activeCompany, invoiceId, reason.trim());
      setOpen(false);
      setReason("");
      notifySuccess("Request sent to the managers");
    } catch (sendError) {
      console.error("Failed to ask for an invoice change", sendError);
      setError(
        errorMessage(sendError, "Couldn’t send the request. Please try again."),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        setError("");
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="shrink-0">
          {again ? "Ask again" : "Ask to change it"}
        </Button>
      </DialogTrigger>
      <DialogContent
        {...keepOpenOnOutsideClick}
        className={`${ruledDialogContentClass} sm:max-w-lg`}
      >
        <RuledDialogHeader
          eyebrow={`Paid invoice · ${taxInvoiceNo || "–"}`}
          lead="Ask to change"
          title="this invoice."
          description="A manager sees this in their notifications. If they approve, you can change the invoice and its payments."
        />
        <div className="flex flex-col gap-2 px-6 py-5">
          <Label htmlFor="change-reason">What needs to change, and why?</Label>
          <Textarea
            id="change-reason"
            rows={3}
            maxLength={500}
            placeholder="The last payment went to the wrong account"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
        <RuledDialogFooter error={error}>
          <Button
            variant="ghost"
            disabled={saving}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            disabled={saving || !reason.trim()}
            onClick={() => void send()}
          >
            {saving ? "Sending…" : "Send request"}
          </Button>
        </RuledDialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Shown on a paid invoice: whether it can be changed, and how to ask. */
export default function InvoiceLockNotice({
  invoiceId,
  taxInvoiceNo,
  access,
  failed,
}: InvoiceLockNoticeProps) {
  if (!access) {
    return failed ? (
      <section className="px-5 py-4 text-sm text-muted-foreground">
        This invoice is paid, so it’s locked. Couldn’t check whether you may
        change it. Reload the page to try again.
      </section>
    ) : null;
  }

  const { canChange, isApprover, request } = access;
  let title = "This invoice is paid, so it’s locked.";
  let detail: string | null =
    "To change it or its payments, ask a manager to approve.";
  if (isApprover) {
    title = "This invoice is paid.";
    detail =
      "As a manager you can still change it and its payments. Balances update with every change.";
  } else if (canChange) {
    title = `${request?.decidedBy || "A manager"} approved your request.`;
    detail = `You can change this invoice and its payments until ${formatDateTime(request?.expiresAt)}.`;
  } else if (request?.status === "pending") {
    title = "Waiting for a manager to approve your request.";
    detail = `Sent ${formatDateTime(request.createdAt)}: “${request.reason}”`;
  } else if (request?.status === "declined") {
    title = `${request.decidedBy || "A manager"} declined your request.`;
    detail = request.note
      ? `“${request.note}”`
      : "No reason was given. The invoice stays locked.";
  } else if (request?.status === "approved") {
    detail =
      "The time you had to change it is over. Ask again if something is still wrong.";
  }

  const Icon = canChange ? LockKeyholeOpen : LockKeyhole;
  return (
    <section className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <Icon
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-sm break-words text-muted-foreground">{detail}</p>
        </div>
      </div>
      {canChange || request?.status === "pending" ? null : (
        <AskDialog
          invoiceId={invoiceId}
          taxInvoiceNo={taxInvoiceNo}
          again={!!request}
        />
      )}
    </section>
  );
}
