"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/finances/running-charts", label: "01 / Running charts" },
  { href: "/finances/invoices", label: "02 / Invoices" },
  { href: "/finances/cash-memos", label: "03 / Cash memos" },
];

/** Finances: running charts, client invoices and cash memos, each on its own page. */
export default function FinancesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col divide-y overflow-y-auto bg-card font-sans">
      <PageHeader
        eyebrow="( Finances )"
        lead="All"
        title="finances."
        description="Running charts, invoices and cash memos across the company."
      />
      <nav
        aria-label="Finances"
        className="flex shrink-0 gap-6 overflow-x-auto px-4"
      >
        {TABS.map((tab) => {
          const active = pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-10 shrink-0 items-center border-b-2 px-1 text-sm",
                active
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
