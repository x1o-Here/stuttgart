"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { useParams } from "next/navigation";
import { LoadingState } from "@/components/shared/loading-state";
import { useAuth } from "@/contexts/auth-context";
import { useCashMemo } from "@/lib/data/cash-memos";
import CashMemoForm from "../../components/cash-memo-form";

export default function EditCashMemoPage() {
  const params = useParams<{ id: string }>();
  const { activeCompany } = useAuth();
  const { data: memo, isLoading } = useCashMemo(activeCompany ?? "", params.id);

  if (isLoading || !activeCompany) {
    return (
      <div className="h-full bg-card p-4 md:p-6">
        <LoadingState message="Loading cash memo..." variant="skeleton" />
      </div>
    );
  }
  if (memo?.invoice) {
    return (
      <div className="flex h-full items-center justify-center bg-card p-6 text-center text-sm text-muted-foreground">
        Cash memo {formatSequence(memo.billNo)} is on invoice{" "}
        {memo.invoice.taxInvoiceNo} and can't be edited. Delete the invoice
        first.
      </div>
    );
  }
  if (!memo) {
    return (
      <div className="flex h-full items-center justify-center bg-card p-6 text-sm text-muted-foreground">
        This cash memo could not be found.
      </div>
    );
  }
  return (
    <div className="h-full overflow-y-auto bg-card font-sans">
      {/* key: a background refetch doesn't reset what the user is typing */}
      <CashMemoForm key={memo.id} memo={memo} />
    </div>
  );
}
