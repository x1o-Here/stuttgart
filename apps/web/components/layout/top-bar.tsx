import { CommandMenu } from "@/components/layout/command-menu";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SidebarTrigger } from "@/components/ui/sidebar";

/** Slim bar above every page: sidebar toggle, search and theme. */
export function TopBar() {
  return (
    <div className="flex h-14 shrink-0 items-center gap-2 border-b bg-canvas px-4 md:px-6">
      <SidebarTrigger className="-ml-2 size-9" />
      <CommandMenu />
      <ThemeToggle className="-mr-2 ml-auto" />
    </div>
  );
}
