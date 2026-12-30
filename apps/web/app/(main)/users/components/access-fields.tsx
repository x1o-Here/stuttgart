"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SelectContent, SelectItem } from "@/components/ui/select";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import { type CompanyOption, getAllCompanies } from "./companies-cache";

/** Shown when the companies to choose from can't be loaded. */
export const COMPANIES_FAILED =
  "Couldn’t load the companies. Close this and open it again to retry.";

/** Active companies to choose from, loaded each time the dialog opens. */
export function useCompanyOptions(open: boolean) {
  const [options, setOptions] = useState<CompanyOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    getAllCompanies()
      .then((companies) => {
        if (!cancelled) setOptions(companies);
      })
      .catch((error) => {
        console.error("Failed to fetch companies:", error);
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  return { options, loading, failed };
}

const ROLES: Role[] = ["general", "manager", "admin", "technician"];

/** The roles someone may give. Only admins can make admins (the server checks too). */
export function RoleOptions({ canPickAdmin }: { canPickAdmin: boolean }) {
  return (
    <SelectContent>
      {ROLES.filter((role) => role !== "admin" || canPickAdmin).map((role) => (
        <SelectItem key={role} value={role}>
          {ROLE_LABELS[role]}
        </SelectItem>
      ))}
    </SelectContent>
  );
}

function getCompanyName(companyOptions: CompanyOption[], companyId: string) {
  return (
    companyOptions.find((company) => company.id === companyId)?.name ??
    companyId
  );
}

export function CompanyMultiSelect({
  id,
  value,
  onChange,
  options,
  loading,
}: {
  id?: string;
  value: string[];
  onChange: (value: string[]) => void;
  options: CompanyOption[];
  loading?: boolean;
}) {
  const [open, setOpen] = useState(false);

  function toggleCompany(companyId: string) {
    onChange(
      value.includes(companyId)
        ? value.filter((id) => id !== companyId)
        : [...value, companyId],
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={loading}
          className={cn(
            "h-auto min-h-9 w-full justify-between py-1.5 font-normal",
            value.length === 0 && "text-muted-foreground",
          )}
        >
          <span className="flex min-w-0 flex-1 flex-wrap gap-1 text-left">
            {loading
              ? "Loading companies..."
              : value.length === 0
                ? "Select companies"
                : value.map((companyId) => (
                    <Badge key={companyId} variant="neutral">
                      {getCompanyName(options, companyId)}
                    </Badge>
                  ))}
          </span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="z-[100] w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
      >
        <Command>
          <CommandList>
            <CommandEmpty>No companies found.</CommandEmpty>
            <CommandGroup>
              {options.map((company) => {
                const isSelected = value.includes(company.id);

                return (
                  <CommandItem
                    key={company.id}
                    value={company.name}
                    onSelect={() => toggleCompany(company.id)}
                  >
                    <span className="flex-1">{company.name}</span>
                    {isSelected ? (
                      <Check className="size-4 opacity-60" />
                    ) : null}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
