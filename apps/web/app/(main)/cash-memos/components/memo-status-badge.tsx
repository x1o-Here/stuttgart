import type { CashMemoStatus } from "@stuttgart/shared/schemas/cash-memos";
import { Badge } from "@/components/ui/badge";

/** Draft until an invoice bills the memo, then Invoiced. */
export function CashMemoStatusBadge({ status }: { status: CashMemoStatus }) {
  return status === "invoiced" ? (
    <Badge variant="success">Invoiced</Badge>
  ) : (
    <Badge variant="neutral">Draft</Badge>
  );
}
