"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export const THEME_OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

const noSubscription = () => () => {};

/** The saved choice; undefined on the server, which can't know it. */
export function useThemeChoice() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  return { theme: mounted ? theme : undefined, setTheme };
}

/** Icon button with the three theme options, for the top bar. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useThemeChoice();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Change theme"
          className={className}
        >
          <Sun className="dark:hidden" />
          <Moon className="hidden dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          {THEME_OPTIONS.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              <option.icon />
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Three labelled choices side by side, for the profile page. */
export function ThemePicker() {
  const { theme, setTheme } = useThemeChoice();

  return (
    <fieldset className="grid grid-cols-3 gap-2">
      <legend className="sr-only">Theme</legend>
      {THEME_OPTIONS.map((option) => {
        const active = theme === option.value;
        return (
          <label
            key={option.value}
            className={cn(
              "flex cursor-pointer flex-col gap-4 rounded-lg border p-3 text-sm transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
              active
                ? "border-foreground bg-accent text-foreground"
                : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
            )}
          >
            <span className="flex items-center justify-between">
              <option.icon className="size-4" />
              <span
                aria-hidden="true"
                className={cn(
                  "size-1.5 rounded-[1px]",
                  active ? "bg-brand" : "bg-input",
                )}
              />
            </span>
            {option.label}
            <input
              type="radio"
              name="theme"
              value={option.value}
              checked={active}
              onChange={() => setTheme(option.value)}
              className="sr-only"
            />
          </label>
        );
      })}
    </fieldset>
  );
}
