"use client";

import { useEffect, useMemo, useState } from "react";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { useAuth } from "@/contexts/auth-context";
import { onLiveCollection } from "@/lib/data/live";
import { toDate } from "@/lib/helpers/to-date";
import {
  type ClientSnapshot,
  calculateInvoiceTotals,
  resolveOutstandingAmount,
  roundMoney,
} from "../invoice-model";
import {
  type ClientInvoice,
  getInvoicesColumns,
  type InvoiceStatus,
  isActiveInvoiceStatus,
} from "./invoices-columns";
import InvoicesTable from "./invoices-table";

const VALID_STATUSES: InvoiceStatus[] = [
  "draft",
  "issued",
  "paid",
  "partial",
  "overdue",
  "cancelled",
];

function normalizeStatus(value: unknown): InvoiceStatus {
  if (
    typeof value === "string" &&
    VALID_STATUSES.includes(value as InvoiceStatus)
  ) {
    return value as InvoiceStatus;
  }
  // Treat explicit "active" from data as an open invoice.
  if (value === "active") return "issued";
  // Legacy / UI synonym for paid.
  if (value === "complete" || value === "completed") return "paid";
  return "issued";
}

type ClientInvoicesSectionProps = {
  client: ClientSnapshot;
};

export default function ClientInvoicesSection({
  client,
}: ClientInvoicesSectionProps) {
  const { activeCompany } = useAuth();
  const [invoices, setInvoices] = useState<ClientInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const columns = useMemo(() => getInvoicesColumns(client.id), [client.id]);

  useEffect(() => {
    if (!activeCompany || !client.id) {
      setInvoices([]);
      setLoading(true);
      return;
    }

    setLoading(true);
    setFailed(false);

    const unsubscribe = onLiveCollection(
      "ledger",
      ["companies", activeCompany, "clients", client.id, "invoices"],
      (snapshot) => {
        const next: ClientInvoice[] = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data() as Record<string, unknown>;
            if (data.entityStatus === false) return null;
            const supplyValue = Number(data.totalAmount) || 0;
            const totals = calculateInvoiceTotals(supplyValue);
            const totalIncludingVat =
              Number(data.totalIncludingVat) || totals.totalIncludingVat;
            let outstandingAmount = resolveOutstandingAmount(
              data.outstandingAmount,
              totalIncludingVat,
            );
            let status = normalizeStatus(data.status);
            if (
              status !== "cancelled" &&
              roundMoney(totalIncludingVat) > 0 &&
              outstandingAmount <= 0
            ) {
              outstandingAmount = 0;
              status = "paid";
            }
            if (status === "paid") {
              outstandingAmount = 0;
            }
            return {
              id: docSnap.id,
              date: toDate(data.date) || new Date(0),
              taxInvoiceNo:
                typeof data.taxInvoiceNo === "string"
                  ? data.taxInvoiceNo
                  : typeof data.invoiceNo === "string"
                    ? data.invoiceNo
                    : "—",
              totalAmount: totalIncludingVat,
              outstandingAmount,
              status,
              isActive: isActiveInvoiceStatus(status),
            } satisfies ClientInvoice;
          })
          .filter((invoice): invoice is ClientInvoice => invoice !== null)
          .sort((a, b) => {
            if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
            return b.date.getTime() - a.date.getTime();
          });

        setInvoices(next);
        setLoading(false);
      },
      (error) => {
        console.error("Failed to fetch invoices:", error);
        setFailed(true);
      },
      { orderBy: "date", direction: "desc" },
    );

    return unsubscribe;
  }, [activeCompany, client.id]);

  if (loading && failed) return <LoadError what="this client’s invoices" />;

  if (loading) {
    return (
      <div className="p-4">
        <LoadingState
          message="Loading invoices..."
          variant="skeleton"
          rows={4}
        />
      </div>
    );
  }

  return <InvoicesTable columns={columns} data={invoices} />;
}
