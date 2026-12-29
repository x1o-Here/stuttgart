"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { useParams } from "next/navigation";
import { isNotFound, LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { useAuth } from "@/contexts/auth-context";
import { useCashMemo } from "@/lib/data/cash-memos";
import CashMemoForm from "../../components/cash-memo-form";

export default function EditCashMemoPage() {
  const params = useParams<{ id: string }>();
  const { activeCompany } = useAuth();
  const { data: memo, error } = useCashMemo(activeCompany ?? "", params.id);

  if (!memo && error && !isNotFound(error)) {
    return (
      <LoadError
        variant="page"
        what="this cash memo"
        back={{ href: "/finances/cash-memos", label: "cash memos" }}
      />
    );
  }

  if (!memo && !error) {
    return (
      <div className="p-4 md:p-8">
        <LoadingState message="Loading cash memo..." variant="skeleton" />
      </div>
    );
  }
  if (memo?.invoice) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
        Cash memo {formatSequence(memo.billNo)} is on invoice{" "}
        {memo.invoice.taxInvoiceNo} and can't be edited. Delete the invoice
        first.
      </div>
    );
  }
  if (!memo) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
        This cash memo could not be found.
      </div>
    );
  }
  return (
    <div className="contents">
      {/* key: a background refetch doesn't reset what the user is typing */}
      <CashMemoForm key={memo.id} memo={memo} />
    </div>
  );
}
