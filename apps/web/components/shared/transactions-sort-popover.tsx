"use client";

import { ArrowUpDown, Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandItem, CommandList } from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type SortOption = {
  label: string;
  column: string;
  direction: "asc" | "desc";
};

interface SortPopoverProps {
  /** The table's current sort; the first entry decides what is shown. */
  sorting: { id: string; desc: boolean }[];
  onSortChange: (column: string, direction: "asc" | "desc") => void;
  options?: readonly SortOption[];
}

const TRANSACTION_OPTIONS: readonly SortOption[] = [
  { label: "Newest first", column: "date", direction: "desc" },
  { label: "Oldest first", column: "date", direction: "asc" },
  { label: "Amount, high to low", column: "amount", direction: "desc" },
  { label: "Amount, low to high", column: "amount", direction: "asc" },
];

/** Toolbar sort control: outline button + popover list with a check mark. */
export function SortPopover({
  sorting,
  onSortChange,
  options = TRANSACTION_OPTIONS,
}: SortPopoverProps) {
  const [open, setOpen] = useState(false);
  const selected = (
    options.find(
      (option) =>
        option.column === sorting[0]?.id &&
        (option.direction === "desc") === sorting[0].desc,
    ) ?? options[0]
  ).label;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" aria-label={`Sort: ${selected}`}>
          <ArrowUpDown />
          Sort: {selected}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-0">
        <div className="border-b px-3 py-2">
          <span className="eyebrow">Sort by</span>
        </div>
        <Command>
          <CommandList>
            {options.map((opt) => (
              <CommandItem
                key={opt.label}
                onSelect={() => {
                  onSortChange(opt.column, opt.direction);
                  setOpen(false);
                }}
              >
                <span className="flex-1">{opt.label}</span>
                {selected === opt.label && <Check className="size-4" />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function TransactionsSortPopover(
  props: Pick<SortPopoverProps, "sorting" | "onSortChange">,
) {
  return <SortPopover {...props} />;
}
