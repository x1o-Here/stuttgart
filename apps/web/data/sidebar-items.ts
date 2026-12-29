import {
  Bell,
  ChartColumn,
  ContactRound,
  Factory,
  Files,
  IdCard,
  Landmark,
  LayoutDashboard,
  Settings2,
  Truck,
  UserCog,
  Warehouse,
} from "lucide-react";
import type { SidebarRouteKey } from "@/lib/active-route";
import { isTechnician, type Role } from "@/lib/auth/roles";

export type SidebarItem = {
  key: SidebarRouteKey;
  title: string;
  href: string;
  icon: typeof LayoutDashboard;
  /** Roles that see the item; omitted = every role except technician. */
  roles?: Role[];
};

export type SidebarGroupItems = { label: string; items: SidebarItem[] };

const SIDEBAR_GROUPS: SidebarGroupItems[] = [
  {
    label: "Overview",
    items: [
      {
        key: "dashboard",
        title: "Dashboard",
        href: "/",
        icon: LayoutDashboard,
      },
      {
        key: "notifications",
        title: "Notifications",
        href: "/notifications",
        icon: Bell,
      },
      { key: "reports", title: "Reports", href: "/reports", icon: ChartColumn },
    ],
  },
  {
    label: "Finance",
    items: [
      { key: "accounts", title: "Accounts", href: "/accounts", icon: Landmark },
      { key: "finances", title: "Documents", href: "/finances", icon: Files },
      {
        key: "clients",
        title: "Clients",
        href: "/clients",
        icon: ContactRound,
      },
      {
        key: "suppliers",
        title: "Suppliers",
        href: "/suppliers",
        icon: Factory,
      },
    ],
  },
  {
    label: "Operations",
    items: [
      { key: "fleet", title: "Fleet", href: "/fleet", icon: Truck },
      {
        key: "inventory",
        title: "Inventory",
        href: "/inventory",
        icon: Warehouse,
        roles: ["admin", "manager", "general", "technician"],
      },
      {
        key: "employees",
        title: "Employees",
        href: "/employees",
        icon: IdCard,
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        key: "users",
        title: "Users",
        href: "/users",
        icon: UserCog,
        roles: ["admin", "manager"],
      },
      {
        key: "settings",
        title: "Settings",
        href: "/settings",
        icon: Settings2,
      },
    ],
  },
];

/** The groups a role can see, without empty ones. */
export function visibleSidebarGroups(role: string | null): SidebarGroupItems[] {
  return SIDEBAR_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      item.roles ? item.roles.includes(role as Role) : !isTechnician(role),
    ),
  })).filter((group) => group.items.length > 0);
}
