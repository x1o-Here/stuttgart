"use client";

import {
  Landmark,
  Plus,
  ReceiptText,
  Search,
  Truck,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { THEME_OPTIONS } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useAuth } from "@/contexts/auth-context";
import { useAccountsContext } from "@/contexts/useAccountsContext";
import { visibleSidebarGroups } from "@/data/sidebar-items";
import { isTechnician } from "@/lib/auth/roles";
import { guardedNavigate, leavePage } from "@/stores/use-leave-guard";
import { useLookupStore } from "@/stores/use-lookup-store";

type Go = (href: string) => void;

/** Ledger records. Technicians have no access, so this never mounts for them. */
function RecordResults({ go }: { go: Go }) {
  const { accounts } = useAccountsContext();
  const vehicles = useLookupStore((s) => s.vehicles);

  return (
    <>
      <CommandGroup heading="Create">
        <CommandItem onSelect={() => go("/running-charts/new")}>
          <Plus />
          New running chart
        </CommandItem>
        <CommandItem onSelect={() => go("/cash-memos/new")}>
          <ReceiptText />
          New cash memo
        </CommandItem>
      </CommandGroup>
      <CommandGroup heading="Vehicles">
        {vehicles.map((vehicle) => (
          <CommandItem
            key={vehicle.id}
            value={`vehicle ${vehicle.name} ${vehicle.id}`}
            onSelect={() => go(`/fleet/${vehicle.id}`)}
          >
            <Truck />
            <span className="font-mono">{vehicle.name}</span>
          </CommandItem>
        ))}
      </CommandGroup>
      <CommandGroup heading="Accounts">
        {accounts.map((account) => (
          <CommandItem
            key={account.id}
            value={`account ${account.name} ${account.id}`}
            onSelect={() => go(`/accounts/${account.id}`)}
          >
            <Landmark />
            <span className="min-w-0 flex-1 truncate">{account.name}</span>
            <span className="text-xs text-muted-foreground">
              {account.accountType}
            </span>
          </CommandItem>
        ))}
      </CommandGroup>
    </>
  );
}

/** Search box in the top bar; opens with Cmd/Ctrl+K from anywhere. */
export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { role } = useAuth();
  const { setTheme } = useTheme();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const go: Go = (href) => {
    setOpen(false);
    guardedNavigate(() => leavePage(router, href));
  };

  return (
    <>
      <Button
        variant="outline"
        aria-label="Search"
        onClick={() => setOpen(true)}
        className="w-9 justify-start px-0 font-normal text-muted-foreground max-sm:justify-center sm:w-64 sm:px-3"
      >
        <Search />
        <span className="hidden flex-1 text-left sm:inline">Search</span>
        <kbd className="hidden font-mono text-[11px] sm:inline">⌘K</kbd>
      </Button>

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search"
        description="Go to a page, vehicle or account, or change the theme."
        showCloseButton={false}
      >
        <CommandInput placeholder="Search pages, vehicles, accounts" />
        <CommandList className="max-h-96">
          <CommandEmpty>Nothing matches.</CommandEmpty>
          <CommandGroup heading="Go to">
            {visibleSidebarGroups(role)
              .flatMap((group) => group.items)
              .map((item) => (
                <CommandItem key={item.key} onSelect={() => go(item.href)}>
                  <item.icon />
                  {item.title}
                </CommandItem>
              ))}
            <CommandItem onSelect={() => go("/profile")}>
              <UserRound />
              Profile
            </CommandItem>
          </CommandGroup>
          {!isTechnician(role) && <RecordResults go={go} />}
          <CommandGroup heading="Theme">
            {THEME_OPTIONS.map((option) => (
              <CommandItem
                key={option.value}
                value={`theme ${option.label}`}
                onSelect={() => {
                  setTheme(option.value);
                  setOpen(false);
                }}
              >
                <option.icon />
                {option.label} theme
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
