"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/finances/running-charts", label: "Journey records" },
  { href: "/finances/invoices", label: "Invoices" },
  { href: "/finances/cash-memos", label: "Cash memos" },
];

/** Documents (at /finances, so old links keep working): running charts, client invoices and cash memos, each on its own page. */
export default function FinancesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <div className="page">
      <PageHeader
        eyebrow="Finance"
        title="Documents"
        description="Journey records, invoices and cash memos across the company."
      />
      <nav
        aria-label="Documents"
        className="flex h-10 w-fit max-w-full shrink-0 items-center overflow-x-auto rounded-lg border bg-muted p-[3px] dark:bg-canvas"
      >
        {TABS.map((tab) => {
          const active = pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-full shrink-0 items-center rounded-md border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                active
                  ? "border-border bg-card text-foreground dark:bg-accent"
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
