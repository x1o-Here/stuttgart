"use client";

import { useMemo } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type AccountOption = { id: string; name: string; accountType?: string };

const OTHER = "Other";
const byName = (a: string, b: string) =>
  a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });

/** Accounts grouped by account type; types and accounts both A–Z. */
export function groupAccountsByType(accounts: AccountOption[]) {
  const groups = new Map<string, AccountOption[]>();
  for (const account of accounts) {
    const type = account.accountType?.trim() || OTHER;
    groups.set(type, [...(groups.get(type) ?? []), account]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === OTHER ? 1 : b === OTHER ? -1 : byName(a, b)))
    .map(([type, items]) => ({
      type,
      accounts: [...items].sort((a, b) => byName(a.name, b.name)),
    }));
}

type Props = {
  value: string;
  onValueChange: (id: string) => void;
  /** The accounts to offer, already narrowed by the caller. */
  accounts: AccountOption[];
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  /** An extra first option such as "All accounts" (filters). */
  allOption?: { value: string; label: string };
};

/** One searchable account dropdown for the whole app, grouped by account type. */
export function AccountSelect({
  value,
  onValueChange,
  accounts,
  placeholder = "Select account",
  disabled,
  id,
  name,
  className,
  allOption,
  ...aria
}: Props) {
  const groups = useMemo(() => groupAccountsByType(accounts), [accounts]);
  return (
    <Select
      name={name}
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
    >
      <SelectTrigger id={id} className={cn("w-full", className)} {...aria}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent searchPlaceholder="Search accounts">
        {allOption ? (
          <SelectItem value={allOption.value}>{allOption.label}</SelectItem>
        ) : null}
        {groups.map((group) => (
          <SelectGroup key={group.type}>
            <SelectLabel>{group.type}</SelectLabel>
            {group.accounts.map((account) => (
              <SelectItem key={account.id} value={account.id}>
                {account.name}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
