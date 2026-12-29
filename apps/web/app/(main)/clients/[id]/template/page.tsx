"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/contexts/auth-context";
import { type CompanyRecord, mapCompanyDoc } from "@/lib/companies/types";
import { onLiveDoc } from "@/lib/data/live";
import InvoicePreview from "../components/invoice-preview";
import {
  type ClientSnapshot,
  getDefaultInvoiceTemplate,
  type InvoiceTemplate,
  mapInvoiceTemplate,
  withCompanySupplier,
} from "../invoice-model";
import EditInvoiceTemplateDialog from "./components/edit-invoice-template-dialog";

export default function ClientInvoiceTemplatePage() {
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
      console.error("Failed to load the invoice template:", error);
      setFailed(true);
    };

    const unsubscribeClient = onLiveDoc(
      "ledger",
      ["companies", activeCompany, "clients", clientId],
      (snapshot) => {
        if (!snapshot.exists()) {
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

  const previewTemplate = useMemo(() => {
    const base = template ?? getDefaultInvoiceTemplate(company);
    return withCompanySupplier(base, company);
  }, [company, template]);

  const loading = clientLoading || companyLoading || templateLoading;

  if (loading && failed) {
    return (
      <LoadError
        variant="page"
        what="the invoice template"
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
          message="Loading invoice template..."
          variant="skeleton"
          rows={6}
        />
      </div>
    );
  }

  if (!client || !clientId) {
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
    <div className="page">
      <PageHeader
        back={{ href: `/clients/${clientId}`, label: client.name }}
        eyebrow={`${client.name}`}
        lead="Invoice"
        title="template."
        description="Preview with sample data"
        actions={
          <EditInvoiceTemplateDialog
            clientId={clientId}
            clientName={client.name}
            company={company}
            template={template}
          />
        }
      />

      <div className="flex flex-col gap-2 p-5">
        <span className="eyebrow normal-case tracking-normal">
          About this template
        </span>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Every invoice already includes the base layout: the Tax Invoice
          header, supplier and client details, delivery fields, the base cost
          columns (No, Date, Vehicle No, Description, Quantity, Rate, Amount),
          totals and signature lines. Supplier details come from the active
          company. Use Manage template to rename and reorder columns, add extra
          ones, set the amount formula and the signing details.
        </p>
      </div>

      <div className="flex-1 bg-dot-grid px-4 py-6 md:px-8 md:py-10">
        <div className="mx-auto w-fit max-w-full overflow-x-auto rounded-md border bg-white shadow-card">
          <InvoicePreview
            template={previewTemplate}
            client={client}
            vatRegistered={company?.vatRegistered ?? true}
            chequePayee={company?.chequePayee || company?.name}
            preview
          />
        </div>
      </div>
    </div>
  );
}
