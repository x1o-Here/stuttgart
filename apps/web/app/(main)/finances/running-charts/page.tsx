"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { useRunningCharts } from "@/lib/data/running-charts";
import { formatDate } from "@/lib/helpers/format-date";
import { formatMoney } from "../../running-charts/components/chart-format";
import { RunningChartActions } from "../../running-charts/components/running-chart-actions";
import { ChartStatusBadge } from "../../running-charts/components/status-badge";
import { FIN_TD, FIN_TH, FinanceSection } from "../components/finance-section";

export default function FinanceRunningChartsPage() {
  const router = useRouter();
  const { activeCompany } = useAuth();
  const { data, isLoading, error } = useRunningCharts(activeCompany ?? "");
  const charts = data ?? [];

  return (
    <FinanceSection
      label="Journey records"
      count={charts.length}
      loading={isLoading}
      // A failed refresh keeps the list already on screen.
      error={data === undefined ? error : null}
      empty="No running charts yet."
      action={
        <Button asChild size="sm" variant="outline">
          <Link href="/running-charts/new">
            <Plus />
            New running chart
          </Link>
        </Button>
      }
    >
      <Table>
        <TableHeader className="bg-surface-muted">
          <TableRow className="hover:bg-transparent">
            <TableHead className={FIN_TH}>Serial</TableHead>
            <TableHead className={FIN_TH}>Start date</TableHead>
            <TableHead className={FIN_TH}>Vehicle</TableHead>
            <TableHead className={FIN_TH}>Driver</TableHead>
            <TableHead className={`${FIN_TH} text-right`}>Trips</TableHead>
            <TableHead className={`${FIN_TH} text-right`}>
              Distance (km)
            </TableHead>
            <TableHead className={`${FIN_TH} text-right`}>Total cost</TableHead>
            <TableHead className={FIN_TH}>Status</TableHead>
            <TableHead className={FIN_TH}>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {charts.map((chart) => (
            <TableRow
              key={chart.id}
              className="cursor-pointer hover:bg-surface-muted"
              onClick={() => router.push(`/running-charts/${chart.id}`)}
            >
              <TableCell className={`font-mono font-medium ${FIN_TD}`}>
                {formatSequence(chart.serialNo)}
              </TableCell>
              <TableCell
                className={`font-mono text-xs tabular-nums text-muted-foreground ${FIN_TD}`}
              >
                {formatDate(chart.startDate)}
              </TableCell>
              <TableCell className={`font-mono ${FIN_TD}`}>
                {chart.vehicleName}
              </TableCell>
              <TableCell className={FIN_TD}>{chart.driverName}</TableCell>
              <TableCell
                className={`text-right font-mono tabular-nums ${FIN_TD}`}
              >
                {chart.tripCount}
              </TableCell>
              <TableCell
                className={`text-right font-mono tabular-nums ${FIN_TD}`}
              >
                {chart.totalDistance.toLocaleString()}
              </TableCell>
              <TableCell
                className={`text-right font-mono tabular-nums ${FIN_TD}`}
              >
                {formatMoney(chart.totalExpenses)}
              </TableCell>
              <TableCell className={FIN_TD}>
                <ChartStatusBadge status={chart.status} />
              </TableCell>
              <TableCell className={`w-[120px] ${FIN_TD}`}>
                <RunningChartActions chart={chart} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </FinanceSection>
  );
}
