export type SidebarRouteKey =
  | "dashboard"
  | "notifications"
  | "reports"
  | "accounts"
  | "clients"
  | "suppliers"
  | "fleet"
  | "finances"
  | "inventory"
  | "employees"
  | "users"
  | "settings"
  | "profile";

const ROUTE_PREFIX_MAP: Record<SidebarRouteKey, string[]> = {
  dashboard: ["/"],
  notifications: ["/notifications"],
  reports: ["/report", "/reports"],
  accounts: ["/account", "/accounts"],
  clients: ["/client", "/clients"],
  suppliers: ["/supplier", "/suppliers"],
  fleet: ["/fleet"],
  finances: [
    "/finances",
    "/cash-memos",
    "/running-charts",
    "/trip-records",
    "/trip-series",
  ],
  inventory: ["/inventory"],
  employees: ["/employee", "/employees"],
  users: ["/user", "/users"],
  settings: ["/settings"],
  profile: ["/profile"],
};

/**
 * Returns the active sidebar route key based on pathname
 */
export function getActiveSidebarRoute(pathname: string): SidebarRouteKey {
  // Normalize: remove trailing slash (except root)
  const normalized = pathname !== "/" ? pathname.replace(/\/$/, "") : pathname;

  for (const [key, prefixes] of Object.entries(ROUTE_PREFIX_MAP)) {
    for (const prefix of prefixes) {
      if (
        normalized === prefix ||
        (prefix !== "/" && normalized.startsWith(`${prefix}/`))
      ) {
        return key as SidebarRouteKey;
      }
    }
  }

  return "dashboard";
}
