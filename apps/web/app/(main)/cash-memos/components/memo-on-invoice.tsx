import {
  type CashMemoInvoiceRef,
  memoOnInvoiceMessage,
} from "@stuttgart/shared/schemas/cash-memos";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Why a memo can't be changed, and the way to the invoice it's on. */
export function MemoOnInvoice({ invoice }: { invoice: CashMemoInvoiceRef }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
      <p className="max-w-prose text-sm text-muted-foreground">
        {memoOnInvoiceMessage(invoice.taxInvoiceNo)}
      </p>
      <Button asChild variant="outline" size="sm">
        <Link href={`/clients/${invoice.clientId}/invoices/${invoice.id}`}>
          Open invoice
        </Link>
      </Button>
    </section>
  );
}
