"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/contexts/auth-context";
import { useSavedState } from "@/hooks/use-saved-state";
import { type CashMemoSummaryDto, useCashMemos } from "@/lib/data/cash-memos";
import { dateSearchText, formatDate } from "@/lib/helpers/format-date";
import { CashMemoActions } from "../../cash-memos/components/cash-memo-actions";
import { CashMemoStatusBadge } from "../../cash-memos/components/memo-status-badge";
import {
  FIN_TD,
  FIN_TH,
  FinanceSection,
  type FinanceSort,
  matchesSearch,
  useFinanceSort,
} from "../components/finance-section";

const STATUS_FILTERS = ["all", "draft", "invoiced"];

const byDate = (a: CashMemoSummaryDto, b: CashMemoSummaryDto) =>
  a.date.localeCompare(b.date);
const byMemoNo = (a: CashMemoSummaryDto, b: CashMemoSummaryDto) =>
  a.billNo - b.billNo;
const SORTS: readonly FinanceSort<CashMemoSummaryDto>[] = [
  { label: "Newest first", column: "date", direction: "desc", compare: byDate },
  { label: "Oldest first", column: "date", direction: "asc", compare: byDate },
  {
    label: "Memo no, high to low",
    column: "memo",
    direction: "desc",
    compare: byMemoNo,
  },
  {
    label: "Memo no, low to high",
    column: "memo",
    direction: "asc",
    compare: byMemoNo,
  },
];

export default function FinanceCashMemosPage() {
  const router = useRouter();
  const { activeCompany } = useAuth();
  const { data, isLoading, error } = useCashMemos(activeCompany ?? "");
  const all = data ?? [];
  const [search, setSearch] = useState("");
  const [status, setStatus] = useSavedState(
    "documents-cash-memos.status",
    "all",
    STATUS_FILTERS,
  );
  const { sort, sortRows } = useFinanceSort("documents-cash-memos.sort", SORTS);
  const memos = sortRows(
    all.filter(
      (item) =>
        (status === "all" || item.status === status) &&
        matchesSearch(search, [
          formatSequence(item.billNo),
          item.vehicleName,
          item.clientName,
          dateSearchText(item.date),
        ]),
    ),
  );

  return (
    <FinanceSection
      label="Cash memos"
      count={memos.length}
      loading={isLoading}
      // A failed refresh keeps the list already on screen.
      error={data === undefined ? error : null}
      filter={{
        search,
        onSearch: setSearch,
        placeholder: "Search by memo no, vehicle, client or date",
        status,
        onStatus: setStatus,
        sort,
        statuses: [
          { value: "draft", label: "Draft" },
          { value: "invoiced", label: "Invoiced" },
        ],
        total: all.length,
      }}
      empty="No cash memos yet."
      action={
        <Button asChild size="sm" variant="outline">
          <Link href="/cash-memos/new">
            <Plus />
            New cash memo
          </Link>
        </Button>
      }
    >
      <Table>
        <TableHeader className="bg-surface-muted">
          <TableRow className="hover:bg-transparent">
            <TableHead className={FIN_TH}>Memo no</TableHead>
            <TableHead className={FIN_TH}>Date</TableHead>
            <TableHead className={FIN_TH}>Vehicle</TableHead>
            <TableHead className={FIN_TH}>Client</TableHead>
            <TableHead className={`${FIN_TH} text-right`}>Trips</TableHead>
            <TableHead className={FIN_TH}>Status</TableHead>
            <TableHead className={FIN_TH}>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {memos.map((memo) => (
            <TableRow
              key={memo.id}
              className="cursor-pointer hover:bg-surface-muted"
              onClick={() => router.push(`/cash-memos/${memo.id}`)}
            >
              <TableCell className={`font-mono font-medium ${FIN_TD}`}>
                {formatSequence(memo.billNo)}
              </TableCell>
              <TableCell
                className={`font-mono text-xs tabular-nums text-muted-foreground ${FIN_TD}`}
              >
                {formatDate(memo.date)}
              </TableCell>
              <TableCell className={`font-mono ${FIN_TD}`}>
                {memo.vehicleName}
              </TableCell>
              <TableCell className={FIN_TD}>{memo.clientName}</TableCell>
              <TableCell
                className={`text-right font-mono tabular-nums ${FIN_TD}`}
              >
                {memo.tripCount}
              </TableCell>
              <TableCell className={FIN_TD}>
                <CashMemoStatusBadge status={memo.status} />
              </TableCell>
              <TableCell className={`w-[120px] ${FIN_TD}`}>
                <CashMemoActions memo={memo} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </FinanceSection>
  );
}
