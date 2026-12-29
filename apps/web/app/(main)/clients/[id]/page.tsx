"use client";

import { ChartColumn, FileText, Plus } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useClient } from "@/lib/data/clients";
import ChangeClientStatusDialog from "./components/change-client-status-dialog";
import ClientInvoicesSection from "./components/client-invoices-section";
import EditClientDialog from "./components/edit-client-dialog";

export default function ClientDetailPage() {
  const params = useParams();
  const { activeCompany } = useAuth();
  const clientId = typeof params.id === "string" ? params.id : undefined;

  const { data: client, isError } = useClient(activeCompany, clientId ?? "");
  const loading = client === undefined && !isError;

  if (loading) {
    return (
      <div className="p-4 md:p-8">
        <LoadingState message="Loading client..." variant="skeleton" rows={4} />
      </div>
    );
  }

  if (client === undefined) {
    return (
      <LoadError
        variant="page"
        what="this client"
        back={{ href: "/clients", label: "clients" }}
      />
    );
  }

  if (!client) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        <span className="eyebrow">Not found</span>
        <p className="heading text-2xl">
          <span className="text-muted-foreground">This client</span> doesn’t
          exist.
        </p>
        <Link
          href="/clients"
          className="font-mono text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Back to clients
        </Link>
      </div>
    );
  }

  const active = client.status === "active";
  const facts = [
    {
      label: "Status",
      value: (
        <Badge variant={active ? "success" : "neutral"}>
          {active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      label: "VAT No",
      value: <span className="font-mono">{client.vatNo || "–"}</span>,
    },
    {
      label: "Contact",
      value: <span className="font-mono">{client.contactNo || "–"}</span>,
    },
    {
      label: "Billing address",
      value: (
        <span className="whitespace-pre-wrap">{client.address || "–"}</span>
      ),
    },
  ];

  return (
    <div className="page">
      <PageHeader
        back={{ href: "/clients", label: "Clients" }}
        eyebrow={"Clients · Client record"}
        title={client.name}
        description={client.vatNo ? `VAT ${client.vatNo}` : undefined}
        actions={
          <Button asChild>
            <Link href={`/clients/${client.id}/invoices/new`}>
              <Plus />
              New invoice
            </Link>
          </Button>
        }
      />

      <dl className="cell-grid sm:grid-cols-2 xl:grid-cols-4">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="flex min-w-0 flex-col gap-2 bg-card px-5 py-4"
          >
            <dt className="eyebrow normal-case tracking-normal">
              {fact.label}
            </dt>
            <dd className="min-w-0 text-sm text-foreground">{fact.value}</dd>
          </div>
        ))}
      </dl>

      <div data-plain className="flex flex-wrap items-center gap-2">
        <EditClientDialog
          clientId={client.id}
          defaultValues={{
            name: client.name,
            address: client.address,
            vatNo: client.vatNo,
            contactNo: client.contactNo,
          }}
        />
        <ChangeClientStatusDialog
          clientId={client.id}
          clientName={client.name}
          currentStatus={client.status}
        />
        <Button variant="outline" asChild>
          <Link href={`/clients/${client.id}/template`}>
            <FileText />
            Invoice template
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href={`/clients/${client.id}/analytics`}>
            <ChartColumn />
            Analytics
          </Link>
        </Button>
      </div>

      <ClientInvoicesSection
        client={{
          id: client.id,
          name: client.name,
          address: client.address,
          vatNo: client.vatNo,
          contactNo: client.contactNo,
        }}
      />
    </div>
  );
}
