"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { LoadError } from "@/components/shared/load-error";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ReportFilterProvider,
  useReportFilter,
} from "@/contexts/report-filter-context";
import {
  AccountsLedgerProvider,
  useAccountsContext,
} from "@/contexts/useAccountsContext";
import { useActiveCompany } from "@/hooks/use-active-company";
import AccountTypeBreakdownChart from "./components/account-type-breakdown-chart";
import CashFlowCompositionChart from "./components/cash-flow-composition-chart";
import CashFlowTable from "./components/cash-flow-table";
import ChartComponent from "./components/chart-component";
import CustomReportsCard from "./components/custom-reports-card";
import DepartmentActivityTable from "./components/department-activity-table";
import MonthEndBalanceTable from "./components/month-end-balance-table";
import ReportFilters from "./components/report-filters";
import ReportsSummaryCards from "./components/reports-summary-cards";
import TwelveMonthTrendChart from "./components/twelve-month-trend-chart";
import { VatTab } from "./components/vat/vat-tab";

function ReportsContent() {
  const { accounts, error } = useAccountsContext();
  const { selectedMonthYear, selectedAccountId } = useReportFilter();
  const accountName =
    selectedAccountId === "all"
      ? "All accounts"
      : (accounts.find((account) => account.id === selectedAccountId)?.name ??
        "Account");

  const { vatRegistered } = useActiveCompany();
  const [selectedTab, setTab] = useState(
    useSearchParams().get("tab") === "vat" ? "vat" : "overview",
  );
  // VAT reports only exist for companies registered for VAT.
  const tab = vatRegistered ? selectedTab : "overview";

  return (
    <div className="page">
      <PageHeader
        eyebrow="Overview"
        title="Reports"
        description={
          tab === "vat"
            ? "Quarterly VAT · tax year from 1 April"
            : `${selectedMonthYear} · ${accountName}`
        }
        actions={tab === "overview" ? <ReportFilters /> : null}
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
        data-plain
        className="flex flex-1 flex-col gap-4"
      >
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {vatRegistered ? <TabsTrigger value="vat">VAT</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="overview" className="stack">
          {/* Every figure here is computed from the ledger. */}
          {error ? <LoadError what="the ledger for these reports" /> : null}
          <ReportsSummaryCards />

          <div data-plain className="grid gap-4 lg:grid-cols-3">
            <div className="min-h-[24rem] lg:col-span-2 lg:min-h-[26rem]">
              <ChartComponent />
            </div>
            <div className="flex min-h-[24rem] lg:row-span-2">
              <CustomReportsCard />
            </div>
            <div className="flex h-96">
              <MonthEndBalanceTable />
            </div>
            <div className="flex h-96">
              <CashFlowTable />
            </div>
          </div>

          <div data-plain className="grid gap-4 lg:grid-cols-2">
            <CashFlowCompositionChart />
            <AccountTypeBreakdownChart />
            <TwelveMonthTrendChart />
            <DepartmentActivityTable />
          </div>
        </TabsContent>

        {vatRegistered ? (
          <TabsContent value="vat" className="flex flex-1 flex-col">
            <VatTab />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

export default function Reports() {
  return (
    <AccountsLedgerProvider mode="all">
      <ReportFilterProvider>
        {/* useSearchParams needs a Suspense boundary to prerender. */}
        <Suspense>
          <ReportsContent />
        </Suspense>
      </ReportFilterProvider>
    </AccountsLedgerProvider>
  );
}
