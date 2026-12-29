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
import { useCashMemos } from "@/lib/data/cash-memos";
import { dateSearchText, formatDate } from "@/lib/helpers/format-date";
import { CashMemoActions } from "../../cash-memos/components/cash-memo-actions";
import { CashMemoStatusBadge } from "../../cash-memos/components/memo-status-badge";
import {
  FIN_TD,
  FIN_TH,
  FinanceSection,
  matchesSearch,
} from "../components/finance-section";

export default function FinanceCashMemosPage() {
  const router = useRouter();
  const { activeCompany } = useAuth();
  const { data, isLoading, error } = useCashMemos(activeCompany ?? "");
  const all = data ?? [];
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const memos = all.filter(
    (item) =>
      (status === "all" || item.status === status) &&
      matchesSearch(search, [
        formatSequence(item.billNo),
        item.vehicleName,
        item.clientName,
        dateSearchText(item.date),
      ]),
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
