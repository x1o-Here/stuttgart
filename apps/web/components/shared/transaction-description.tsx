"use client";

import Link from "next/link";
import { TruncatedText } from "@/components/shared/truncated-text";
import type { TransactionSource } from "@/lib/helpers/transaction-source";

/** Why an entry has no actions of its own, when it isn't owned by a document. */
function historyNote(tags: string[] | undefined) {
  if (tags?.includes("reversal")) return "Reversal entry";
  if (tags?.includes("deleted")) return "Deleted entry";
  if (tags?.includes("corrected")) return "Corrected entry";
  return null;
}

/** Description cell of a ledger list, with the document that made the entry. */
export function TransactionDescription({
  description,
  source,
  tags,
}: {
  description: string;
  source?: TransactionSource;
  tags?: string[];
}) {
  const note = historyNote(tags);
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <TruncatedText>{description}</TruncatedText>
      {source ? (
        <TruncatedText
          className="text-xs text-muted-foreground"
          tooltip={source.label}
        >
          <Link
            href={source.href}
            className="underline underline-offset-2 hover:text-foreground"
          >
            {source.label}
          </Link>
        </TruncatedText>
      ) : note ? (
        <span className="text-xs text-muted-foreground">{note}</span>
      ) : null}
    </div>
  );
}
