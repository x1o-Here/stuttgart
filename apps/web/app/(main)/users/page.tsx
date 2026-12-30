"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/auth-context";
import AddUserDialog from "./components/add-user-dialog";
import AuditLogsTable from "./components/audit-logs-table";
import CompaniesTable from "./components/companies-table";
import CompanyFormDialog from "./components/company-form-dialog";
import UsersTable from "./components/users-table";

const TITLES: Record<string, string> = {
  users: "Users",
  companies: "Companies",
  "audit-logs": "Audit log",
};

export default function UserManagementPage() {
  const { role, loading } = useAuth();
  const router = useRouter();
  const [usersRefreshToken, setUsersRefreshToken] = useState(0);
  const [companiesRefreshToken, setCompaniesRefreshToken] = useState(0);
  const [tab, setTab] = useState("users");
  const [inviteFailed, setInviteFailed] = useState<{
    username: string;
    email: string;
  } | null>(null);

  useEffect(() => {
    if (!loading && role !== "admin" && role !== "manager") {
      router.push("/");
    }
  }, [role, loading, router]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <LoadingState message="Checking access..." />
      </div>
    );
  }

  if (role !== "admin" && role !== "manager") {
    return null;
  }

  return (
    <div className="page page-fill">
      <PageHeader
        eyebrow="Administration"
        title={TITLES[tab]}
        actions={
          tab === "users" ? (
            <AddUserDialog
              onCreated={() => {
                setInviteFailed(null);
                setUsersRefreshToken((token) => token + 1);
              }}
              onInviteFailed={setInviteFailed}
            />
          ) : tab === "companies" ? (
            <CompanyFormDialog
              mode="create"
              onSaved={() => setCompaniesRefreshToken((token) => token + 1)}
            />
          ) : null
        }
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
        data-plain
        className="flex min-h-0 flex-1 flex-col gap-4"
      >
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="companies">Companies</TabsTrigger>
          <TabsTrigger value="audit-logs">Audit log</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="stack min-h-0 flex-1">
          {inviteFailed ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-danger-soft px-4 py-3 text-sm text-destructive"
            >
              <p className="min-w-0 flex-1 break-words">
                {inviteFailed.username} was created, but the invitation to{" "}
                {inviteFailed.email} couldn’t be sent. To send it again, open
                their menu in the list and choose “Send password reset”.
              </p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setInviteFailed(null)}
              >
                Dismiss
              </Button>
            </div>
          ) : null}
          <UsersTable refreshToken={usersRefreshToken} />
        </TabsContent>

        <TabsContent value="companies" className="stack min-h-0 flex-1">
          <CompaniesTable refreshToken={companiesRefreshToken} />
        </TabsContent>

        <TabsContent value="audit-logs" className="stack min-h-0 flex-1">
          <AuditLogsTable />
        </TabsContent>
      </Tabs>
    </div>
  );
}
