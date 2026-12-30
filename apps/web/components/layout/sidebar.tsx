"use client";

import { signOut } from "firebase/auth";
import { Check, ChevronsUpDown, LogOut, Regex, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/auth-context";
import { visibleSidebarGroups } from "@/data/sidebar-items";
import { getActiveSidebarRoute } from "@/lib/active-route";
import { roleLabel } from "@/lib/auth/roles";
import { useNotifications } from "@/lib/data/invoice-changes";
import { auth } from "@/lib/firebase/firebase-client";
import { notifyError } from "@/lib/helpers/notify";
import { guardedNavigate, leavePage } from "@/stores/use-leave-guard";

/** Records belong to one company, so these paths can't survive a switch. */
function isRecordPath(pathname: string) {
  return (
    pathname.split("/").filter(Boolean).length > 1 &&
    !pathname.startsWith("/finances/") &&
    !pathname.startsWith("/settings/")
  );
}

function CompanySwitcher() {
  const { companies, activeCompany, setActiveCompany } = useAuth();
  const { isMobile } = useSidebar();
  const pathname = usePathname();
  const router = useRouter();
  const current = companies.find((company) => company.id === activeCompany);

  function switchTo(companyId: string) {
    if (companyId === activeCompany) return;
    guardedNavigate(() => {
      setActiveCompany(companyId);
      if (isRecordPath(pathname)) leavePage(router, "/");
    });
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              tooltip={current?.name ?? "Stuttgart"}
              className="data-[state=open]:bg-sidebar-accent"
            >
              <span className="flex size-8 shrink-0 items-center justify-center">
                <Regex className="size-6 text-brand" strokeWidth={1.5} />
              </span>
              <span className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate font-bodoni text-xl font-light">
                  Stuttgart
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {current?.name ?? "No company"}
                </span>
              </span>
              <ChevronsUpDown className="text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            side={isMobile ? "bottom" : "right"}
            className="min-w-56"
          >
            <DropdownMenuLabel className="eyebrow font-normal">
              Company
            </DropdownMenuLabel>
            {companies.length === 0 ? (
              <DropdownMenuItem disabled>No company assigned</DropdownMenuItem>
            ) : (
              companies.map((company) => (
                <DropdownMenuItem
                  key={company.id}
                  onSelect={() => switchTo(company.id)}
                >
                  <span className="min-w-0 flex-1 truncate">
                    {company.name}
                  </span>
                  {company.id === activeCompany && (
                    <Check aria-label="Active" />
                  )}
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function UserMenu() {
  const { username, role, user } = useAuth();
  const { isMobile, setOpenMobile } = useSidebar();
  const router = useRouter();

  async function handleLogout() {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Failed to log out", error);
      notifyError("Couldn’t sign you out. Please try again.");
    }
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              tooltip={username || "Account"}
              className="data-[state=open]:bg-sidebar-accent"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-foreground font-mono text-xs text-background">
                {(username || "U").slice(0, 2).toUpperCase()}
              </span>
              <span className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate text-sm font-medium">
                  {username || "User"}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {roleLabel(role)}
                </span>
              </span>
              <ChevronsUpDown className="text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            side={isMobile ? "top" : "right"}
            className="min-w-56"
          >
            <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
              {user?.email ?? username}
            </DropdownMenuLabel>
            <DropdownMenuItem
              onSelect={() =>
                guardedNavigate(() => {
                  setOpenMobile(false);
                  leavePage(router, "/profile");
                })
              }
            >
              <UserRound />
              Profile and appearance
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => guardedNavigate(() => void handleLogout())}
            >
              <LogOut />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/**
 * App navigation. Collapses to an icon rail (Cmd/Ctrl+B, the top-bar button or
 * the edge), and becomes a slide-over sheet on phones.
 */
export default function AppSidebar() {
  const pathname = usePathname();
  const activeRoute = getActiveSidebarRoute(pathname);
  const { role } = useAuth();
  const { setOpenMobile } = useSidebar();
  const { data: notifications } = useNotifications();
  const unread = notifications?.unread ?? 0;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center py-0">
        <CompanySwitcher />
      </SidebarHeader>

      <SidebarContent className="gap-1 py-2 group-data-[collapsible=icon]:overflow-y-auto">
        {visibleSidebarGroups(role).map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="eyebrow font-normal">
              {group.label}
            </SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => {
                const isActive = activeRoute === item.key;
                const badge = item.key === "notifications" ? unread : 0;
                return (
                  <SidebarMenuItem key={item.key}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={
                        badge ? `${item.title} (${badge} new)` : item.title
                      }
                      className="h-9 text-muted-foreground data-[active=true]:font-medium data-[active=true]:text-foreground"
                    >
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setOpenMobile(false)}
                      >
                        <span className="relative">
                          <item.icon className="size-4" />
                          {badge > 0 && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-0.5 -right-0.5 hidden size-1.5 rounded-full bg-brand group-data-[collapsible=icon]:block"
                            />
                          )}
                        </span>
                        <span className="flex-1">{item.title}</span>
                        {badge > 0 && (
                          <span className="rounded-sm bg-foreground px-1.5 font-mono text-[11px] leading-5 tabular-nums text-background group-data-[collapsible=icon]:hidden">
                            {badge}
                            <span className="sr-only"> new</span>
                          </span>
                        )}
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="mask-dots h-4 w-1 shrink-0 bg-brand group-data-[collapsible=icon]:hidden"
                          />
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <UserMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
