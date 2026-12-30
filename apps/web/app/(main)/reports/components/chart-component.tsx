"use client";

import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { LoadingState } from "@/components/shared/loading-state";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { useReportFilter } from "@/contexts/report-filter-context";
import { useAccountsContext } from "@/contexts/useAccountsContext";
import { ChartLegendPopover } from "./chart-legend-popover";
import {
  accountColors,
  OVERFLOW_SERIES_COLOR,
  SERIES_COLORS,
} from "./report-colors";
import { ReportPanel } from "./report-panel";

export default function ChartComponent() {
  const { accounts, loading, error } = useAccountsContext();
  const colors = useMemo(() => accountColors(accounts), [accounts]);
  const { selectedMonthYear, selectedAccountId, setSelectedAccountId } =
    useReportFilter();

  // Determine which accounts to display
  const activeAccounts = useMemo(() => {
    if (selectedAccountId === "all") return accounts;
    return accounts.filter((acc) => acc.id === selectedAccountId);
  }, [accounts, selectedAccountId]);

  // Generate chart configuration dynamically for labels and colors
  const chartConfig = useMemo(() => {
    const config: any = {};
    activeAccounts.forEach((acc) => {
      config[acc.id] = {
        label: acc.name,
        color: colors.get(acc.id),
      };
    });
    return config;
  }, [activeAccounts, colors]);

  // Calculate daily data with multiple account entries
  const chartData = useMemo(() => {
    const [monthStr, yearStr] = selectedMonthYear.split(" ");
    const monthIndex = new Date(`${monthStr} 1, ${yearStr}`).getMonth();
    const year = parseInt(yearStr);

    const firstDayOfMonth = new Date(year, monthIndex, 1);
    const lastDayOfMonth = new Date(year, monthIndex + 1, 0);
    const daysInMonth = lastDayOfMonth.getDate();

    // 1️⃣ Initialize data structure for each day
    const dailyData: any[] = Array.from({ length: daysInMonth }, (_, i) => ({
      date: i + 1,
    }));

    // 2️⃣ Calculate for each active account
    activeAccounts.forEach((acc) => {
      let currentBalance = acc.initialBalance;

      // Calculate starting balance for the month
      acc.transactions.forEach((tx) => {
        const txDate = new Date(tx.date);
        if (txDate < firstDayOfMonth) {
          currentBalance += tx.type === "credit" ? tx.amount : -tx.amount;
        }
      });

      // Fill in daily balances
      for (let day = 1; day <= daysInMonth; day++) {
        acc.transactions.forEach((tx) => {
          const txDate = new Date(tx.date);
          if (
            txDate.getDate() === day &&
            txDate.getMonth() === monthIndex &&
            txDate.getFullYear() === year
          ) {
            currentBalance += tx.type === "credit" ? tx.amount : -tx.amount;
          }
        });
        dailyData[day - 1][acc.id] = currentBalance;
      }
    });

    return dailyData;
  }, [activeAccounts, selectedMonthYear]);

  const caption =
    selectedAccountId === "all"
      ? `Daily balance · ${selectedMonthYear}${
          accounts.length > SERIES_COLORS.length
            ? ` · ${SERIES_COLORS.length} largest balances in color`
            : ""
        }`
      : `Daily balance · ${selectedMonthYear}`;

  return (
    <ReportPanel
      label="Account balance trends"
      caption={caption}
      actions={
        loading || error ? null : (
          <ChartLegendPopover
            items={accounts.map((acc) => ({
              id: acc.id,
              label: acc.name,
              color: colors.get(acc.id) ?? OVERFLOW_SERIES_COLOR,
            }))}
            selectedId={selectedAccountId}
            onSelect={setSelectedAccountId}
          />
        )
      }
    >
      {error ? (
        <p className="my-auto py-6 text-center text-sm text-muted-foreground">
          Not loaded
        </p>
      ) : loading ? (
        <LoadingState
          message="Loading account trends..."
          variant="bar"
          className="my-auto"
        />
      ) : (
        <ChartContainer config={chartConfig} className="h-full min-h-64 w-full">
          <LineChart
            data={chartData}
            margin={{ top: 8, right: 8, left: 8, bottom: 0 }}
          >
            <CartesianGrid vertical={false} strokeDasharray="2 4" />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={72}
              tickFormatter={(value) => Number(value).toLocaleString()}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            {activeAccounts.map((acc) => (
              <Line
                key={acc.id}
                type="monotone"
                dataKey={acc.id}
                stroke={colors.get(acc.id)}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                name={acc.name}
              />
            ))}
          </LineChart>
        </ChartContainer>
      )}
    </ReportPanel>
  );
}
