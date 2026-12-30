"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { useAuth } from "@/contexts/auth-context";
import { type CompanyRecord, mapCompanyDoc } from "@/lib/companies/types";
import { useInvoiceChangeAccess } from "@/lib/data/invoice-changes";
import { onLiveDoc } from "@/lib/data/live";
import CreateInvoiceForm from "../../../components/create-invoice-form";
import {
  type ClientInvoiceDocument,
  mapClientInvoiceDocument,
  withCompanySupplier,
} from "../../../invoice-model";

export default function EditClientInvoicePage() {
  const params = useParams();
  const { activeCompany } = useAuth();
  const clientId = typeof params.id === "string" ? params.id : undefined;
  const invoiceId =
    typeof params.invoiceId === "string" ? params.invoiceId : undefined;
  const [invoice, setInvoice] = useState<ClientInvoiceDocument | null>(null);
  const [company, setCompany] = useState<CompanyRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [companyLoading, setCompanyLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!activeCompany || !clientId || !invoiceId) return;

    setLoading(true);
    setFailed(false);
    // Without an error handler a failed load would show "Loading" forever.
    const onError = (error: Error) => {
      console.error("Failed to load this invoice:", error);
      setFailed(true);
    };

    const unsubscribeInvoice = onLiveDoc(
      "ledger",
      ["companies", activeCompany, "clients", clientId, "invoices", invoiceId],
      (snapshot) => {
        if (!snapshot.exists() || snapshot.data().entityStatus === false) {
          setInvoice(null);
          setNotFound(true);
        } else {
          const mapped = mapClientInvoiceDocument(
            snapshot.id,
            snapshot.data() as Record<string, unknown>,
          );
          if (mapped.status === "cancelled") {
            setInvoice(null);
            setNotFound(true);
          } else {
            setInvoice(mapped);
            setNotFound(false);
          }
        }
        setLoading(false);
      },
      onError,
    );

    const unsubscribeCompany = onLiveDoc(
      "ledger",
      ["companies", activeCompany],
      (snapshot) => {
        setCompany(
          snapshot.exists()
            ? mapCompanyDoc(
                snapshot.id,
                snapshot.data() as Record<string, unknown>,
              )
            : null,
        );
        setCompanyLoading(false);
      },
      onError,
    );

    return () => {
      unsubscribeInvoice();
      unsubscribeCompany();
    };
  }, [activeCompany, clientId, invoiceId]);

  const paid = invoice?.status === "paid";
  const { data: access, isError: accessFailed } = useInvoiceChangeAccess(
    activeCompany,
    invoiceId,
    paid,
  );
  // Once the form is open it stays open, so nothing typed is lost if the
  // invoice gets paid or the approval runs out. The server checks on save.
  const [opened, setOpened] = useState(false);
  if (invoice && !opened && (!paid || access?.canChange)) setOpened(true);

  const editTemplate = useMemo(() => {
    if (!invoice) return null;
    return withCompanySupplier(invoice.template, company);
  }, [company, invoice]);

  const pageLoading = loading || companyLoading || (paid && !opened && !access);

  if (pageLoading && (failed || accessFailed)) {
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

  if (pageLoading) {
    return (
      <div className="p-4 md:p-8">
        <LoadingState
          message="Loading invoice..."
          variant="skeleton"
          rows={8}
        />
      </div>
    );
  }

  if (notFound || !invoice || !editTemplate) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        <span className="eyebrow">Not found</span>
        <p className="heading text-2xl">
          <span className="text-muted-foreground">This invoice</span> can’t be
          edited or doesn’t exist.
        </p>
      </div>
    );
  }

  if (!opened) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        <span className="eyebrow">Paid invoice</span>
        <p className="heading text-2xl">
          <span className="text-muted-foreground">A manager has to</span>{" "}
          approve changes first.
        </p>
        <Link
          href={`/clients/${clientId}/invoices/${invoice.id}`}
          className="font-mono text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Ask from the invoice page
        </Link>
      </div>
    );
  }

  return (
    <div className="contents">
      <CreateInvoiceForm
        client={invoice.client}
        template={editTemplate}
        invoice={invoice}
        vatRegistered={company?.vatRegistered ?? true}
        invoiceCode={company?.invoiceCode}
      />
    </div>
  );
}
