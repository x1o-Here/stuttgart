"use client";

import { INVOICE_CHANGE_HOURS } from "@stuttgart/shared/schemas/invoice-changes";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { OptionalMark } from "@/components/shared/optional-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/auth-context";
import {
  decideInvoiceChange,
  type InvoiceChangeRequestDto,
} from "@/lib/data/invoice-changes";
import { errorMessage } from "@/lib/helpers/error-message";
import { formatDateTime } from "@/lib/helpers/format-date";
import { notifySuccess } from "@/lib/helpers/notify";

const STATUS = {
  pending: { label: "Waiting", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  declined: { label: "Declined", variant: "neutral" },
} as const;

function AnswerDialog({
  request,
  approve,
}: {
  request: InvoiceChangeRequestDto;
  approve: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const noteId = `note-${approve}-${request.id}`;

  async function answer() {
    try {
      setSaving(true);
      setError("");
      await decideInvoiceChange(request, { approve, note: note.trim() });
      setOpen(false);
      notifySuccess(
        `Request ${approve ? "approved" : "declined"} · ${request.taxInvoiceNo}`,
      );
    } catch (answerError) {
      console.error("Failed to answer the request", answerError);
      setError(
        errorMessage(
          answerError,
          "Couldn’t save your answer. Please try again.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ConfirmationDialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        setError("");
        setOpen(next);
      }}
      trigger={
        <Button size="sm" variant={approve ? "default" : "outline"}>
          {approve ? "Approve" : "Decline"}
        </Button>
      }
      eyebrow={`Paid invoice · ${request.taxInvoiceNo}`}
      lead={approve ? "Approve" : "Decline"}
      title="this change?"
      description={
        approve
          ? `${request.requestedBy} can change this invoice and its payments for the next ${INVOICE_CHANGE_HOURS} hours. Every change is kept in the audit log.`
          : `The invoice stays locked. ${request.requestedBy} sees your answer in their notifications.`
      }
      confirmLabel={saving ? "Saving…" : approve ? "Approve" : "Decline"}
      cancelLabel="Cancel"
      destructive={false}
      pending={saving}
      keepOpen
      error={error}
      onConfirm={() => void answer()}
    >
      {approve ? null : (
        <div className="flex flex-col gap-2">
          <Label htmlFor={noteId}>
            Reason <OptionalMark />
          </Label>
          <Textarea
            id={noteId}
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      )}
    </ConfirmationDialog>
  );
}

export function NotificationRow({
  request,
  canAnswer,
}: {
  request: InvoiceChangeRequestDto;
  canAnswer: boolean;
}) {
  const router = useRouter();
  const { companies, activeCompany, setActiveCompany } = useAuth();
  const status = STATUS[request.status];

  /** The invoice may belong to another company than the one on screen. */
  function openInvoice() {
    if (request.companyId !== activeCompany) {
      setActiveCompany(request.companyId);
    }
    router.push(`/clients/${request.clientId}/invoices/${request.invoiceId}`);
  }

  return (
    <li className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-start md:justify-between">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <Badge variant={status.variant}>{status.label}</Badge>
          <span>
            <span className="font-medium">
              {request.mine ? "You" : request.requestedBy}
            </span>{" "}
            asked to change invoice{" "}
            <span className="font-mono">{request.taxInvoiceNo}</span>
          </span>
        </p>
        <p className="text-sm break-words text-muted-foreground">
          “{request.reason}”
        </p>
        <p className="font-mono text-xs text-muted-foreground">
          {[
            request.clientName,
            companies.length > 1 ? request.companyName : null,
            formatDateTime(request.createdAt),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {request.status === "pending" ? null : (
          <p className="text-sm break-words">
            {status.label} by {request.decidedBy || "a manager"},{" "}
            {formatDateTime(request.decidedAt)}
            {request.note ? `: “${request.note}”` : ""}
            {request.status === "approved" ? (
              <span className="text-muted-foreground">
                {" "}
                · open until {formatDateTime(request.expiresAt)}
              </span>
            ) : null}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" onClick={openInvoice}>
          Open invoice
        </Button>
        {canAnswer ? (
          <>
            <AnswerDialog request={request} approve={false} />
            <AnswerDialog request={request} approve />
          </>
        ) : null}
      </div>
    </li>
  );
}
