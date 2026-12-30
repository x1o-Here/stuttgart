"use client";

import { useParams } from "next/navigation";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { useSupplier } from "@/hooks/use-suppliers";
import { SupplierInvoiceForm } from "../../../components/supplier-invoice-form";

export default function NewSupplierInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const { supplier, loading, error } = useSupplier(id);

  if (loading) {
    return (
      <div className="p-4 md:p-8">
        <LoadingState
          message="Loading supplier..."
          variant="skeleton"
          rows={6}
        />
      </div>
    );
  }

  if (error) {
    return (
      <LoadError
        variant="page"
        what="this supplier"
        back={{ href: "/suppliers", label: "suppliers" }}
      />
    );
  }

  if (!supplier) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        <span className="eyebrow">Not found</span>
        <p className="heading text-2xl">
          <span className="text-muted-foreground">This supplier</span> could not
          be found.
        </p>
      </div>
    );
  }

  return (
    <div className="contents">
      <SupplierInvoiceForm supplier={supplier} />
    </div>
  );
}
