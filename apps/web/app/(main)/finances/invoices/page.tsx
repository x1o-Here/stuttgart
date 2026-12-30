"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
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
import {
  type InvoiceSummaryDto,
  useCompanyInvoices,
} from "@/lib/data/invoices";
import { dateSearchText, formatDate } from "@/lib/helpers/format-date";
import {
  invoiceStatusLabel,
  invoiceStatusVariant,
} from "../../clients/[id]/components/invoices-columns";
import { formatMoney } from "../../running-charts/components/chart-format";
import {
  FIN_TD,
  FIN_TH,
  FinanceSection,
  type FinanceSort,
  matchesSearch,
  useFinanceSort,
} from "../components/finance-section";
import { NewInvoiceButton } from "../components/new-invoice-button";

const STATUSES = (["issued", "partial", "paid"] as const).map((value) => ({
  value,
  label: invoiceStatusLabel(value),
}));

const STATUS_FILTERS = ["all", ...STATUSES.map((item) => item.value)];

const byDate = (a: InvoiceSummaryDto, b: InvoiceSummaryDto) =>
  a.date.localeCompare(b.date);
const byTotal = (a: InvoiceSummaryDto, b: InvoiceSummaryDto) =>
  a.totalIncludingVat - b.totalIncludingVat;
const byOutstanding = (a: InvoiceSummaryDto, b: InvoiceSummaryDto) =>
  a.outstandingAmount - b.outstandingAmount;
const SORTS: readonly FinanceSort<InvoiceSummaryDto>[] = [
  { label: "Newest first", column: "date", direction: "desc", compare: byDate },
  { label: "Oldest first", column: "date", direction: "asc", compare: byDate },
  {
    label: "Total, high to low",
    column: "total",
    direction: "desc",
    compare: byTotal,
  },
  {
    label: "Total, low to high",
    column: "total",
    direction: "asc",
    compare: byTotal,
  },
  {
    label: "Outstanding, high to low",
    column: "outstanding",
    direction: "desc",
    compare: byOutstanding,
  },
  {
    label: "Outstanding, low to high",
    column: "outstanding",
    direction: "asc",
    compare: byOutstanding,
  },
];

export default function FinanceInvoicesPage() {
  const router = useRouter();
  const { activeCompany } = useAuth();
  const { data, isLoading, error } = useCompanyInvoices(activeCompany ?? "");
  const all = data ?? [];
  const [search, setSearch] = useState("");
  const [status, setStatus] = useSavedState(
    "documents-invoices.status",
    "all",
    STATUS_FILTERS,
  );
  const { sort, sortRows } = useFinanceSort("documents-invoices.sort", SORTS);
  const invoices = sortRows(
    all.filter(
      (item) =>
        (status === "all" || item.status === status) &&
        matchesSearch(search, [
          item.taxInvoiceNo,
          item.clientName,
          dateSearchText(item.date),
        ]),
    ),
  );

  return (
    <FinanceSection
      label="Invoices"
      count={invoices.length}
      loading={isLoading}
      // A failed refresh keeps the list already on screen.
      error={data === undefined ? error : null}
      filter={{
        search,
        onSearch: setSearch,
        placeholder: "Search by invoice no, client or date",
        status,
        onStatus: setStatus,
        sort,
        statuses: STATUSES,
        total: all.length,
      }}
      empty="No invoices yet. Add the first one with New invoice."
      action={<NewInvoiceButton />}
    >
      <Table>
        <TableHeader className="bg-surface-muted">
          <TableRow className="hover:bg-transparent">
            <TableHead className={FIN_TH}>Invoice no</TableHead>
            <TableHead className={FIN_TH}>Date</TableHead>
            <TableHead className={FIN_TH}>Client</TableHead>
            <TableHead className={`${FIN_TH} text-right`}>Total</TableHead>
            <TableHead className={`${FIN_TH} text-right`}>
              Outstanding
            </TableHead>
            <TableHead className={FIN_TH}>Status</TableHead>
            <TableHead className={FIN_TH}>
              <span className="sr-only">Open</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((invoice) => {
            const href = `/clients/${invoice.clientId}/invoices/${invoice.id}`;
            return (
              <TableRow
                key={invoice.id}
                className="cursor-pointer hover:bg-surface-muted"
                onClick={() => router.push(href)}
              >
                <TableCell className={`font-mono font-medium ${FIN_TD}`}>
                  {invoice.taxInvoiceNo || "Unnumbered"}
                </TableCell>
                <TableCell
                  className={`font-mono text-xs tabular-nums text-muted-foreground ${FIN_TD}`}
                >
                  {formatDate(invoice.date)}
                </TableCell>
                <TableCell className={FIN_TD}>{invoice.clientName}</TableCell>
                <TableCell
                  className={`text-right font-mono tabular-nums ${FIN_TD}`}
                >
                  {formatMoney(invoice.totalIncludingVat)}
                </TableCell>
                <TableCell
                  className={`text-right font-mono tabular-nums ${FIN_TD}`}
                >
                  {formatMoney(invoice.outstandingAmount)}
                </TableCell>
                <TableCell className={FIN_TD}>
                  <Badge variant={invoiceStatusVariant(invoice.status)}>
                    {invoiceStatusLabel(invoice.status)}
                  </Badge>
                </TableCell>
                <TableCell className={`w-12 text-right ${FIN_TD}`}>
                  <Link
                    href={href}
                    aria-label={`Open invoice ${invoice.taxInvoiceNo}`}
                    className="ml-auto flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <ArrowUpRight className="size-4" />
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </FinanceSection>
  );
}
