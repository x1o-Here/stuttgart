"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { tripRecordLabel } from "@stuttgart/shared/running-charts/status";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { isNotFound, LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { SectionLabel } from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useCashMemo } from "@/lib/data/cash-memos";
import { tripRecordHref } from "@/lib/data/trip-series";
import { formatDate } from "@/lib/helpers/format-date";
import {
  formatNumber,
  TD,
  TH,
} from "../../running-charts/components/chart-format";
import { DeleteCashMemoDialog } from "../components/cash-memo-actions";
import { CashMemoStatusBadge } from "../components/memo-status-badge";

const LOCKED = "On an invoice; delete the invoice to change this memo";

export default function CashMemoPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { activeCompany } = useAuth();
  const { data: memo, error } = useCashMemo(activeCompany ?? "", params.id);
  const [confirmDelete, setConfirmDelete] = useState(false);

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
  if (!memo) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        <span className="eyebrow">Not found</span>
        <p className="heading text-2xl">
          <span className="text-muted-foreground">This cash memo</span> could
          not be found.
        </p>
      </div>
    );
  }

  const billNo = formatSequence(memo.billNo);
  const facts = [
    ["Memo no", billNo, true],
    ["Date", formatDate(memo.date), false],
    ["Vehicle", memo.vehicleName, true],
    ["Client", memo.clientName, false],
  ] as const;

  return (
    <div className="page">
      <PageHeader
        back={{ href: "/finances/cash-memos", label: "Cash memos" }}
        eyebrow={`Documents · ${memo.vehicleName}`}
        lead="Cash memo"
        title={<span className="font-mono">{billNo}</span>}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {memo.clientName} · {formatDate(memo.date)}
            <CashMemoStatusBadge status={memo.status} />
            {memo.invoice ? (
              <Link
                href={`/clients/${memo.invoice.clientId}/invoices/${memo.invoice.id}`}
                className="font-mono underline underline-offset-4"
              >
                Invoice {memo.invoice.taxInvoiceNo}
              </Link>
            ) : null}
          </span>
        }
        actions={
          <>
            {memo.invoice ? (
              <Button variant="outline" disabled title={LOCKED}>
                <Pencil />
                Edit
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link href={`/cash-memos/${memo.id}/edit`}>
                  <Pencil />
                  Edit
                </Link>
              </Button>
            )}
            <Button
              variant="outline"
              disabled={!!memo.invoice}
              title={memo.invoice ? LOCKED : undefined}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 />
              Delete
            </Button>
          </>
        }
      />
      <DeleteCashMemoDialog
        memo={memo}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        onDeleted={() => router.push("/finances/cash-memos")}
      />

      <dl className="cell-grid sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(([label, value, mono]) => (
          <div
            key={label}
            className="flex min-w-0 flex-col gap-2 bg-card px-5 py-4"
          >
            <dt className="eyebrow normal-case tracking-normal">{label}</dt>
            <dd className={`min-w-0 text-sm ${mono ? "font-mono" : ""}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <section className="flex flex-col">
        <div className="px-4 py-3 md:px-6">
          <SectionLabel>Trips</SectionLabel>
        </div>
        <div className="overflow-auto border-t">
          <table className="w-full min-w-max text-sm">
            <thead className="bg-surface-muted">
              <tr>
                <th className={TH}>Trip record</th>
                <th className={TH}>Trip</th>
                <th className={TH}>Date</th>
                <th className={TH}>Company</th>
                <th className={TH}>Start → End</th>
                <th className={`${TH} text-right`}>Weight (t)</th>
                <th className={TH}>Bill no</th>
                <th className={`${TH} pr-4 md:pr-6`}>CRN no</th>
              </tr>
            </thead>
            <tbody>
              {memo.trips.map((t) => (
                <tr key={t.id} className="border-b last:border-b-0">
                  <td className={`${TD} py-2.5`}>
                    <Link
                      href={tripRecordHref(t.source)}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {tripRecordLabel(t.source.kind, t.source.serialNo)}
                    </Link>
                  </td>
                  <td className={`${TD} py-2.5 font-mono`}>{t.tripNo}</td>
                  <td className={`${TD} py-2.5 font-mono text-xs tabular-nums`}>
                    {formatDate(t.date)}
                  </td>
                  <td className={`${TD} py-2.5`}>{t.company || "–"}</td>
                  <td className={`${TD} py-2.5`}>
                    {t.start} → {t.end}
                  </td>
                  <td
                    className={`${TD} py-2.5 text-right font-mono tabular-nums`}
                  >
                    {t.weightTons === null
                      ? "–"
                      : formatNumber(t.weightTons, 3)}
                  </td>
                  <td className={`${TD} py-2.5 font-mono`}>
                    {t.billNo || "–"}
                  </td>
                  <td className={`${TD} py-2.5 pr-4 font-mono md:pr-6`}>
                    {t.crnNo || "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
