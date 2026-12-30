"use client";

import { FileText, Pencil } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useInvoiceChangeAccess } from "@/lib/data/invoice-changes";
import { onLiveCollection, onLiveDoc } from "@/lib/data/live";
import { formatDate } from "@/lib/helpers/format-date";
import {
  invoiceStatusLabel,
  invoiceStatusVariant,
} from "../../components/invoices-columns";
import {
  type ClientInvoiceDocument,
  type InvoicePayment,
  mapClientInvoiceDocument,
  mapInvoicePayment,
  roundMoney,
} from "../../invoice-model";
import DeleteInvoiceDialog from "./components/delete-invoice-dialog";
import InvoiceLockNotice from "./components/invoice-lock-notice";
import InvoicePaymentsSection from "./components/invoice-payments-section";
import InvoiceSummaryCard from "./components/invoice-summary-card";

export default function ClientInvoiceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { activeCompany } = useAuth();
  const clientId = typeof params.id === "string" ? params.id : undefined;
  const invoiceId =
    typeof params.invoiceId === "string" ? params.invoiceId : undefined;
  const [invoice, setInvoice] = useState<ClientInvoiceDocument | null>(null);
  const [payments, setPayments] = useState<InvoicePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paymentsFailed, setPaymentsFailed] = useState(false);

  useEffect(() => {
    if (!activeCompany || !clientId || !invoiceId) return;

    setLoading(true);
    setFailed(false);
    return onLiveDoc(
      "ledger",
      ["companies", activeCompany, "clients", clientId, "invoices", invoiceId],
      (snapshot) => {
        if (!snapshot.exists() || snapshot.data().entityStatus === false) {
          setInvoice(null);
          setNotFound(true);
        } else {
          setInvoice(
            mapClientInvoiceDocument(
              snapshot.id,
              snapshot.data() as Record<string, unknown>,
            ),
          );
          setNotFound(false);
        }
        setLoading(false);
      },
      (error) => {
        console.error("Failed to fetch invoice:", error);
        setFailed(true);
      },
    );
  }, [activeCompany, clientId, invoiceId]);

  useEffect(() => {
    if (!activeCompany || !clientId || !invoiceId) {
      setPayments([]);
      setPaymentsLoading(true);
      return;
    }

    setPaymentsLoading(true);
    setPaymentsFailed(false);
    return onLiveCollection(
      "ledger",
      [
        "companies",
        activeCompany,
        "clients",
        clientId,
        "invoices",
        invoiceId,
        "payments",
      ],
      (snapshot) => {
        setPayments(
          snapshot.docs
            .map((docSnap) => {
              const data = docSnap.data() as Record<string, unknown>;
              if (data.entityStatus === false) return null;
              return mapInvoicePayment(docSnap.id, data);
            })
            .filter((payment): payment is InvoicePayment => payment !== null),
        );
        setPaymentsLoading(false);
      },
      (error) => {
        console.error("Failed to fetch invoice payments:", error);
        setPaymentsFailed(true);
      },
      { orderBy: "date", direction: "desc" },
    );
  }, [activeCompany, clientId, invoiceId]);

  const paidAmount = useMemo(
    () =>
      roundMoney(payments.reduce((sum, payment) => sum + payment.amount, 0)),
    [payments],
  );

  const paid = invoice?.status === "paid";
  const { data: access, isError: accessFailed } = useInvoiceChangeAccess(
    activeCompany,
    invoiceId,
    paid,
  );
  const locked =
    invoice?.status === "cancelled" || (paid && !access?.canChange);

  if (loading && failed) {
    return (
      <LoadError
        variant="page"
        what="this invoice"
        back={{
          href: clientId ? `/clients/${clientId}` : "/clients",
          label: "client",
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="p-4 md:p-8">
        <LoadingState
          message="Loading invoice..."
          variant="skeleton"
          rows={6}
        />
      </div>
    );
  }

  if (notFound || !invoice || !clientId) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        <span className="eyebrow">Not found</span>
        <p className="heading text-2xl">
          <span className="text-muted-foreground">This invoice</span> doesn’t
          exist.
        </p>
        <Link
          href={clientId ? `/clients/${clientId}` : "/clients"}
          className="font-mono text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Back to client
        </Link>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader
        back={{
          href: `/clients/${clientId}`,
          label: invoice.client.name || "Client",
        }}
        eyebrow={`${invoice.client.name || "Client"} · Invoices`}
        lead="Tax invoice"
        title={invoice.taxInvoiceNo || "Untitled"}
        description={
          invoice.date.getTime()
            ? `Dated ${formatDate(invoice.date)}`
            : undefined
        }
        actions={
          <>
            <Badge variant={invoiceStatusVariant(invoice.status)}>
              {invoiceStatusLabel(invoice.status)}
            </Badge>
            <Button
              variant="outline"
              disabled={locked}
              onClick={() =>
                router.push(`/clients/${clientId}/invoices/${invoice.id}/edit`)
              }
            >
              <Pencil />
              Edit
            </Button>
            <DeleteInvoiceDialog
              clientId={clientId}
              invoiceId={invoice.id}
              taxInvoiceNo={invoice.taxInvoiceNo}
              disabled={locked || paymentsLoading}
              hasPayments={payments.length > 0}
            />
            <Button asChild>
              <Link
                href={`/clients/${clientId}/invoices/${invoice.id}/document`}
              >
                <FileText />
                View document
              </Link>
            </Button>
          </>
        }
      />
      {paid ? (
        <InvoiceLockNotice
          invoiceId={invoice.id}
          taxInvoiceNo={invoice.taxInvoiceNo}
          access={access}
          failed={accessFailed && !access}
        />
      ) : null}
      <InvoiceSummaryCard invoice={invoice} paidAmount={paidAmount} />
      <InvoicePaymentsSection
        clientId={clientId}
        invoice={invoice}
        payments={payments}
        locked={locked}
        loading={paymentsLoading}
        failed={paymentsLoading && paymentsFailed}
      />
    </div>
  );
}
