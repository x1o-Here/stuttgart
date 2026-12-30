"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLookupStore } from "@/stores/use-lookup-store";

/**
 * Trip records are opened from many places (Dashboard, Documents, a vehicle, a
 * cash memo, search), so their Back and Cancel go to the page the user came
 * from. The main layout remembers it; per tab, and kept over a reload.
 */
const KEY = "origin";

/** Trip record pages themselves, and forms, which would come back empty. */
const NOT_AN_ORIGIN =
  /^\/(trip-records|running-charts|trip-series)(\/|$)|\/(new|edit)$/;

/** The page's own name, and what one record under it is called. */
const PAGES: Record<string, [list: string, record: string]> = {
  accounts: ["Accounts", "Account"],
  "cash-memos": ["Cash memos", "Cash memo"],
  clients: ["Clients", "Client"],
  employees: ["Employees", "Employee"],
  fleet: ["Fleet", "Vehicle"],
  inventory: ["Inventory", "Inventory"],
  notifications: ["Notifications", "Notifications"],
  profile: ["Profile", "Profile"],
  reports: ["Reports", "Report"],
  settings: ["Settings", "Settings"],
  suppliers: ["Suppliers", "Supplier"],
  users: ["Users", "Users"],
};
const DOCUMENTS: Record<string, string> = {
  "cash-memos": "Cash memos",
  invoices: "Invoices",
};

/** Called once, by the main layout. */
export function useRememberOrigin() {
  const pathname = usePathname();
  useEffect(() => {
    if (!NOT_AN_ORIGIN.test(pathname)) sessionStorage.setItem(KEY, pathname);
  }, [pathname]);
}

/** Where a trip record page goes back to; the Trip records list if unknown. */
export function useOrigin(): { href: string; label: string } {
  const [href] = useState(() =>
    typeof window === "undefined" ? null : sessionStorage.getItem(KEY),
  );
  const vehicles = useLookupStore((s) => s.vehicles);

  if (href === "/") return { href, label: "Dashboard" };
  const [page = "", id] = href?.split("/").slice(1) ?? [];
  if (href && page === "finances" && DOCUMENTS[id]) {
    return { href, label: DOCUMENTS[id] };
  }
  if (href && PAGES[page]) {
    const [list, record] = PAGES[page];
    const vehicle = vehicles.find((v) => page === "fleet" && v.id === id);
    return { href, label: vehicle?.name ?? (id ? record : list) };
  }
  return { href: "/finances/trip-records", label: "Trip records" };
}
