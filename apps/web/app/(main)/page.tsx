"use client";

import { format } from "date-fns";
import { ReceiptText, Truck } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { DitherField } from "@/components/shared/dots";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import {
  AccountsLedgerProvider,
  useAccountsContext,
} from "@/contexts/useAccountsContext";
import { AddTransactionDialog } from "./components/logistics/add-transaction-dialog";
import { buildLedgerTransactions } from "./components/logistics/build-ledger-transactions";
import { transactionsColumns } from "./components/logistics/columns";
import { DashboardTransactionsTable } from "./components/logistics/data-table";
import { MonthOverview } from "./components/month-overview";

function greeting(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function DashboardHero() {
  const { username, companies, activeCompany } = useAuth();
  const now = new Date();
  const companyName = companies.find((c) => c.id === activeCompany)?.name;

  return (
    <section className="relative">
      <DitherField className="absolute inset-y-0 right-0 hidden h-full w-3/5 opacity-55 md:block dark:opacity-60" />
      <div className="relative flex max-w-2xl flex-col gap-6 p-5 md:p-8">
        <div className="flex flex-col gap-2">
          <span className="eyebrow">
            {[companyName, format(now, "EEEE, d MMMM yyyy")]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <h1 className="heading text-3xl leading-tight md:text-4xl">
            <span className="text-muted-foreground">{greeting(now)},</span>{" "}
            {username || "there"}.
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <AddTransactionDialog />
          <Button asChild variant="outline">
            <Link href="/running-charts/new">
              <Truck />
              New running chart
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/cash-memos/new">
              <ReceiptText />
              New cash memo
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function HomeContent() {
  const { accounts, loading, error } = useAccountsContext();

  const transactionsData = useMemo(
    () => buildLedgerTransactions(accounts),
    [accounts],
  );

  return (
    <div className="page">
      <DashboardHero />
      {loading ? (
        <div className="p-5">
          <LoadingState
            message="Loading transactions..."
            variant="skeleton"
            rows={8}
          />
        </div>
      ) : error ? (
        <LoadError what="transactions" />
      ) : (
        <>
          <MonthOverview transactions={transactionsData} />
          <DashboardTransactionsTable
            columns={transactionsColumns}
            data={transactionsData}
          />
        </>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <AccountsLedgerProvider mode="all">
      <HomeContent />
    </AccountsLedgerProvider>
  );
}
