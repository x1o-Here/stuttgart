"use client";

import {
  ArrowUpRight,
  Building,
  Building2,
  Factory,
  type LucideIcon,
  Tags,
  UserCog,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { useActiveCompany } from "@/hooks/use-active-company";
import {
  type CollectionKey,
  useLookupFailed,
  useLookupStore,
} from "@/stores/use-lookup-store";

type SettingCard = {
  name: string;
  description: string;
  icon: LucideIcon;
  href: string;
  /** Right-hand figure, e.g. an entry count. */
  aside: ReactNode;
};

function SettingsGroup({
  title,
  description,
  cards,
}: {
  title: string;
  description: string;
  cards: SettingCard[];
}) {
  return (
    <div data-plain className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base font-medium">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.name}
            href={card.href}
            className="group flex min-w-0 flex-col gap-8 rounded-lg border bg-card p-5 transition-colors outline-none hover:border-input hover:bg-surface-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <div className="flex items-center justify-between gap-2">
              <card.icon className="size-5 text-muted-foreground" />
              <ArrowUpRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
            </div>
            <div className="flex items-end justify-between gap-4">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="font-medium text-foreground">{card.name}</span>
                <p className="text-sm text-muted-foreground">
                  {card.description}
                </p>
              </div>
              {card.aside}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function EntryCount({ count }: { count: number | null }) {
  return (
    <p className="flex shrink-0 items-baseline gap-1.5">
      <span className="font-mono text-2xl font-light tabular-nums text-foreground">
        {count ?? "–"}
      </span>
      <span className="text-xs text-muted-foreground">entries</span>
    </p>
  );
}

export default function SettingsPage() {
  const accountTypes = useLookupStore((s) => s.accountTypes);
  const departments = useLookupStore((s) => s.departments);
  const supplierTypes = useLookupStore((s) => s.supplierTypes);
  const employeeRoles = useLookupStore((s) => s.employeeRoles);
  const listsLoading = useLookupStore((s) => s.loading);
  const listsFailed = useLookupFailed("account-types");
  /** Counts that haven't loaded show "–", never zero. */
  const unknown = (key: CollectionKey) => listsFailed || listsLoading[key];
  const {
    company,
    loading: companyLoading,
    error: companyError,
    vatRegistered,
  } = useActiveCompany();

  const organization: SettingCard[] = [
    {
      name: "Organization",
      description: `${
        companyLoading ? "Loading…" : company?.name || "Active company"
      }: company details, VAT registration and invoice settings.`,
      icon: Building2,
      href: "/settings/organization",
      aside: (
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          {companyLoading || companyError
            ? "–"
            : vatRegistered
              ? "VAT registered"
              : "No VAT"}
        </span>
      ),
    },
  ];

  const lookupLists: SettingCard[] = [
    {
      name: "Account types",
      description: "Groups for your accounts, such as Bank, Cash or Client.",
      icon: Tags,
      href: "/settings/account-types",
      aside: (
        <EntryCount
          count={unknown("account-types") ? null : accountTypes.length}
        />
      ),
    },
    {
      name: "Departments",
      description:
        "Departments that transactions are recorded under, such as Operations or Workshop.",
      icon: Building,
      href: "/settings/departments",
      aside: (
        <EntryCount
          count={unknown("departments") ? null : departments.length}
        />
      ),
    },
    {
      name: "Supplier types",
      description:
        "Categories for suppliers, such as Fuel, Spare parts or Tyres.",
      icon: Factory,
      href: "/settings/supplier-types",
      aside: (
        <EntryCount
          count={unknown("supplier-types") ? null : supplierTypes.length}
        />
      ),
    },
    {
      name: "Employee roles",
      description:
        "Roles employees can have. Employees with the Driver role can be picked on trip records.",
      icon: UserCog,
      href: "/settings/employee-roles",
      aside: (
        <EntryCount
          count={unknown("employee-roles") ? null : employeeRoles.length}
        />
      ),
    },
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Administration"
        title="Settings"
        description="Organization options and the lists used in forms"
      />
      <SettingsGroup
        title="Organization"
        description="Settings for the active company."
        cards={organization}
      />
      <SettingsGroup
        title="Lists used in forms"
        description="The choices people pick from when they fill in a form."
        cards={lookupLists}
      />
    </div>
  );
}
