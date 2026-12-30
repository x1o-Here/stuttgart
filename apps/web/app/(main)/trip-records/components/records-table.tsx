"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import {
  TRIP_RECORD_KIND_LABEL,
  type TripRecordKind,
} from "@stuttgart/shared/running-charts/status";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  draftHref,
  type TripRecordRow,
  tripRecordHref,
} from "@/lib/data/trip-series";
import { formatDate } from "@/lib/helpers/format-date";
import { FIN_TD, FIN_TH } from "../../finances/components/finance-section";
import { formatMoney } from "../../running-charts/components/chart-format";
import { DraftActions, TripRecordActions } from "./record-actions";
import { ChartStatusBadge } from "./status-badge";

const NUMBER = `text-right font-mono tabular-nums ${FIN_TD}`;

/** Running charts, trip series and their drafts in one list. */
export function TripRecordsTable({
  records,
  showVehicle = true,
  kind,
}: {
  records: TripRecordRow[];
  /** Off on a vehicle's own page. */
  showVehicle?: boolean;
  /** Set when every record is of this kind; leaves out the columns it doesn't need. */
  kind?: TripRecordKind;
}) {
  const router = useRouter();
  return (
    <Table>
      <TableHeader className="bg-surface-muted">
        <TableRow className="hover:bg-transparent">
          <TableHead className={FIN_TH}>Serial</TableHead>
          {kind ? null : <TableHead className={FIN_TH}>Type</TableHead>}
          <TableHead className={FIN_TH}>Date</TableHead>
          {showVehicle ? (
            <TableHead className={FIN_TH}>Vehicle</TableHead>
          ) : null}
          <TableHead className={FIN_TH}>Driver</TableHead>
          <TableHead className={`${FIN_TH} text-right`}>Trips</TableHead>
          <TableHead className={`${FIN_TH} text-right`}>
            Distance (km)
          </TableHead>
          {kind === "series" ? null : (
            <TableHead className={`${FIN_TH} text-right`}>Total cost</TableHead>
          )}
          <TableHead className={FIN_TH}>Status</TableHead>
          <TableHead className={FIN_TH}>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {records.map((record) => {
          const { serialNo, status } = record;
          const href =
            status === "unfinished"
              ? draftHref(record)
              : tripRecordHref(record);
          return (
            <TableRow
              key={record.id}
              className="cursor-pointer hover:bg-surface-muted"
              onClick={() => router.push(href)}
            >
              <TableCell className={FIN_TD}>
                <Link
                  href={href}
                  onClick={(event) => event.stopPropagation()}
                  className="font-mono font-medium underline-offset-4 hover:underline"
                >
                  {serialNo === null ? (
                    <span title="Not numbered yet">–</span>
                  ) : (
                    formatSequence(serialNo)
                  )}
                </Link>
              </TableCell>
              {kind ? null : (
                <TableCell className={FIN_TD}>
                  {TRIP_RECORD_KIND_LABEL[record.kind]}
                </TableCell>
              )}
              <TableCell
                className={`font-mono text-xs tabular-nums text-muted-foreground ${FIN_TD}`}
              >
                {formatDate(record.date)}
              </TableCell>
              {showVehicle ? (
                <TableCell className={`font-mono ${FIN_TD}`}>
                  <Names names={record.vehicleNames} />
                </TableCell>
              ) : null}
              <TableCell className={FIN_TD}>
                <Names names={record.driverNames} />
              </TableCell>
              <TableCell className={NUMBER}>{record.tripCount}</TableCell>
              <TableCell className={NUMBER}>
                {record.totalDistance?.toLocaleString() ?? "–"}
              </TableCell>
              {kind === "series" ? null : (
                <TableCell className={NUMBER}>
                  {record.totalExpenses === null
                    ? "–"
                    : formatMoney(record.totalExpenses)}
                </TableCell>
              )}
              <TableCell className={FIN_TD}>
                {status === "unfinished" ? (
                  <span className="flex flex-col items-start gap-1">
                    <Badge variant="info">Draft</Badge>
                    <span className="text-xs text-muted-foreground">
                      {record.savedBy}
                    </span>
                  </span>
                ) : (
                  <ChartStatusBadge status={status} />
                )}
              </TableCell>
              <TableCell className={`w-[120px] ${FIN_TD}`}>
                {status === "unfinished" || serialNo === null ? (
                  <DraftActions draft={record} href={href} />
                ) : (
                  <TripRecordActions record={{ ...record, serialNo, status }} />
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

/** The first name, and how many more there are. */
function Names({ names }: { names: string[] }) {
  if (names.length === 0) return "–";
  return (
    <span title={names.length > 1 ? names.join(", ") : undefined}>
      {names[0]}
      {names.length > 1 ? (
        <span className="text-muted-foreground"> +{names.length - 1}</span>
      ) : null}
    </span>
  );
}
