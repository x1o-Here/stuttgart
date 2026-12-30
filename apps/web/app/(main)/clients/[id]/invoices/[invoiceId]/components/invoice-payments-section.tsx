"use client";

import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import type {
  ClientInvoiceDocument,
  InvoicePayment,
} from "../../../invoice-model";
import InvoicePaymentsTable from "./invoice-payments-table";

type InvoicePaymentsSectionProps = {
  clientId: string;
  invoice: ClientInvoiceDocument;
  payments: InvoicePayment[];
  locked: boolean;
  loading?: boolean;
  failed?: boolean;
};

export default function InvoicePaymentsSection({
  clientId,
  invoice,
  payments,
  locked,
  loading = false,
  failed = false,
}: InvoicePaymentsSectionProps) {
  if (failed) return <LoadError what="this invoice’s payments" />;

  if (loading) {
    return (
      <div className="p-4">
        <LoadingState
          message="Loading payments..."
          variant="skeleton"
          rows={4}
        />
      </div>
    );
  }

  return (
    <InvoicePaymentsTable
      clientId={clientId}
      invoice={invoice}
      payments={payments}
      locked={locked}
    />
  );
}
