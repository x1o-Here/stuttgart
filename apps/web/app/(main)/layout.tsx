"use client";

import { useState } from "react";
import { DataSourceBanner } from "@/components/layout/data-source-banner";
import { RoleGate } from "@/components/layout/role-gate";
import AppSidebar from "@/components/layout/sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { LeaveGuardHost } from "@/components/shared/leave-guard-host";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { RequireAuth, useAuth } from "@/contexts/auth-context";
import { LookupSubscription } from "@/contexts/lookup-context";
import { AccountsProvider } from "@/contexts/useAccountsContext";
import { useRememberOrigin } from "@/hooks/use-origin";
import { isTechnician } from "@/lib/auth/roles";

/** Technicians never see ledger pages, so they skip the accounts listeners. */
function LedgerProviders({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();
  if (isTechnician(role)) return children;
  return <AccountsProvider>{children}</AccountsProvider>;
}

/** Mounts only once signed in, so reading the cookie can't break hydration. */
function AppShell({ children }: { children: React.ReactNode }) {
  const [defaultOpen] = useState(
    () => !document.cookie.includes("sidebar_state=false"),
  );
  useRememberOrigin();

  return (
    <SidebarProvider
      defaultOpen={defaultOpen}
      className="h-svh bg-canvas font-sans"
    >
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="min-h-0 flex-1 overflow-auto bg-dot-grid">
          <RoleGate>{children}</RoleGate>
        </main>
      </div>
      <DataSourceBanner />
      <LeaveGuardHost />
      <Toaster />
    </SidebarProvider>
  );
}

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RequireAuth>
      <LedgerProviders>
        <LookupSubscription>
          <AppShell>{children}</AppShell>
        </LookupSubscription>
      </LedgerProviders>
    </RequireAuth>
  );
}
