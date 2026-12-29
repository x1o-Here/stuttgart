"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/auth-context";
import AddUserDialog from "./components/add-user-dialog";
import AuditLogsTable from "./components/audit-logs-table";
import CompaniesTable from "./components/companies-table";
import CompanyFormDialog from "./components/company-form-dialog";
import UsersTable from "./components/users-table";

const TAB_COPY: Record<string, { lead: string; title: string }> = {
  users: { lead: "Team and", title: "access." },
  companies: { lead: "Companies and", title: "suppliers." },
  "audit-logs": { lead: "Audit", title: "log." },
};

export default function UserManagementPage() {
  const { role, loading } = useAuth();
  const router = useRouter();
  const [usersRefreshToken, setUsersRefreshToken] = useState(0);
  const [companiesRefreshToken, setCompaniesRefreshToken] = useState(0);
  const [tab, setTab] = useState("users");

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

  const copy = TAB_COPY[tab] ?? TAB_COPY.users;

  return (
    <div className="page page-fill">
      <PageHeader
        eyebrow={`Administration · ${role === "admin" ? "Admin" : "Manager"}`}
        lead={copy.lead}
        title={copy.title}
        actions={
          tab === "users" ? (
            <AddUserDialog
              onCreated={() => setUsersRefreshToken((token) => token + 1)}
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
