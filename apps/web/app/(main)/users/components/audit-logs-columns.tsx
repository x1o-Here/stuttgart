"use client";

import type { AuditRecordRef } from "@stuttgart/shared/schemas/identity";
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { TruncatedText } from "@/components/shared/truncated-text";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/auth-context";
import type { AuditLogEntry } from "@/lib/data/identity";
import { formatDateTime } from "@/lib/helpers/format-date";
import { notifySuccess } from "@/lib/helpers/notify";

export type AuditLogRow = AuditLogEntry;

const BASE: Record<AuditRecordRef["kind"], string> = {
  client: "/clients",
  "client-invoice": "/clients",
  supplier: "/suppliers",
  "supplier-invoice": "/suppliers",
  account: "/accounts",
  vehicle: "/fleet",
  "running-chart": "/running-charts",
  "trip-series": "/trip-series",
  "cash-memo": "/cash-memos",
  report: "/reports",
};

const recordHref = ({ kind, id, parentId }: AuditRecordRef) =>
  parentId ? `${BASE[kind]}/${parentId}/invoices/${id}` : `${BASE[kind]}/${id}`;

/** What happened, linked to its record while there is one to open. */
function Description({ log }: { log: AuditLogRow }) {
  const { activeCompany, setActiveCompany } = useAuth();
  if (!log.record) return log.description || "–";
  return (
    <Link
      href={recordHref(log.record)}
      className="underline decoration-border underline-offset-4 hover:decoration-current"
      onClick={() => {
        // Records open in the company on screen, so move to the entry's own.
        if (log.companyId === activeCompany) return;
        setActiveCompany(log.companyId);
        notifySuccess(`Switched to ${log.companyName}`);
      }}
    >
      {log.description || "Open record"}
    </Link>
  );
}

function actionVariant(action?: string) {
  switch (action) {
    case "create":
      return "success" as const;
    case "update":
      return "info" as const;
    case "delete":
      return "danger" as const;
    default:
      return "neutral" as const;
  }
}

export const auditLogsColumns: ColumnDef<AuditLogRow>[] = [
  {
    id: "createdAt",
    accessorFn: (row) => row.createdAt?.getTime() ?? 0,
    header: "When",
    size: 170,
    cell: ({ row }) => (
      <span className="font-mono text-xs tabular-nums text-muted-foreground">
        {row.original.createdAt ? formatDateTime(row.original.createdAt) : "–"}
      </span>
    ),
  },
  {
    accessorKey: "action",
    header: "Action",
    size: 100,
    cell: ({ row }) => (
      <Badge
        variant={actionVariant(row.original.action)}
        className="capitalize"
      >
        {row.original.action || "–"}
      </Badge>
    ),
    filterFn: (row, _id, value: string) => {
      if (!value || value === "all") return true;
      return row.original.action === value;
    },
  },
  {
    accessorKey: "description",
    header: "Description",
    size: 320,
    cell: ({ row }) => (
      <span className="block whitespace-normal text-foreground">
        <Description log={row.original} />
      </span>
    ),
  },
  {
    id: "user",
    accessorFn: (row) => row.username,
    header: "User",
    size: 130,
    cell: ({ row }) => (
      <TruncatedText className="font-medium text-foreground">
        {row.original.username || "–"}
      </TruncatedText>
    ),
    filterFn: (row, _id, value: string) => {
      if (!value || value === "all") return true;
      return row.original.userId === value;
    },
  },
  {
    id: "company",
    accessorFn: (row) => row.companyName,
    header: "Company",
    size: 180,
    cell: ({ row }) => (
      <TruncatedText className="font-medium text-foreground">
        {row.original.companyName || "–"}
      </TruncatedText>
    ),
    filterFn: (row, _id, value: string) => {
      if (!value || value === "all") return true;
      return row.original.companyId === value;
    },
  },
];
