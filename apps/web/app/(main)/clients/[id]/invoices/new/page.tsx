"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { useAuth } from "@/contexts/auth-context";
import { type CompanyRecord, mapCompanyDoc } from "@/lib/companies/types";
import { onLiveDoc } from "@/lib/data/live";
import CreateInvoiceForm from "../../components/create-invoice-form";
import {
  type ClientSnapshot,
  getDefaultInvoiceTemplate,
  type InvoiceTemplate,
  mapInvoiceTemplate,
  withCompanySupplier,
} from "../../invoice-model";

export default function CreateClientInvoicePage() {
  const params = useParams();
  const { activeCompany } = useAuth();
  const clientId = typeof params.id === "string" ? params.id : undefined;
  const [client, setClient] = useState<ClientSnapshot | null>(null);
  const [company, setCompany] = useState<CompanyRecord | null>(null);
  const [template, setTemplate] = useState<InvoiceTemplate | null>(null);
  const [clientLoading, setClientLoading] = useState(true);
  const [companyLoading, setCompanyLoading] = useState(true);
  const [templateLoading, setTemplateLoading] = useState(true);

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!activeCompany || !clientId) return;

    setFailed(false);
    // Without an error handler a failed load would show "Loading" forever.
    const onError = (error: Error) => {
      console.error("Failed to load the invoice form:", error);
      setFailed(true);
    };

    const unsubscribeClient = onLiveDoc(
      "ledger",
      ["companies", activeCompany, "clients", clientId],
      (snapshot) => {
        if (!snapshot.exists() || snapshot.data()?.entityStatus === false) {
          setClient(null);
        } else {
          const data = snapshot.data();
          setClient({
            id: snapshot.id,
            name: data.name || "Unnamed Client",
            address: data.address || "",
            vatNo: data.vatNo || "",
            contactNo: data.contactNo || "",
          });
        }
        setClientLoading(false);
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

    const unsubscribeTemplate = onLiveDoc(
      "ledger",
      [
        "companies",
        activeCompany,
        "clients",
        clientId,
        "invoice-template",
        "config",
      ],
      (snapshot) => {
        setTemplate(
          snapshot.exists()
            ? mapInvoiceTemplate(snapshot.data() as Record<string, unknown>)
            : null,
        );
        setTemplateLoading(false);
      },
      onError,
    );

    return () => {
      unsubscribeClient();
      unsubscribeCompany();
      unsubscribeTemplate();
    };
  }, [activeCompany, clientId]);

  const effectiveTemplate = useMemo(() => {
    const base = template ?? getDefaultInvoiceTemplate(company);
    return withCompanySupplier(base, company);
  }, [company, template]);

  const loading = clientLoading || companyLoading || templateLoading;

  if (loading && failed) {
    return (
      <LoadError
        variant="page"
        what="the invoice form"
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
          message="Loading invoice form..."
          variant="skeleton"
          rows={8}
        />
      </div>
    );
  }

  if (!client) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        <span className="eyebrow">Not found</span>
        <p className="heading text-2xl">
          <span className="text-muted-foreground">This client</span> could not
          be found.
        </p>
      </div>
    );
  }

  return (
    <div className="contents">
      <CreateInvoiceForm
        client={client}
        template={effectiveTemplate}
        vatRegistered={company?.vatRegistered ?? true}
        invoiceCode={company?.invoiceCode}
      />
    </div>
  );
}
