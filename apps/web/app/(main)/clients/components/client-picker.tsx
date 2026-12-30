"use client";

import { Check, ChevronsUpDown, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Client } from "@/lib/data/clients";
import { cn } from "@/lib/utils";
import AddClientDialog from "./add-client-dialog";

type ClientPickerProps = {
  /** Picked client; "" when none is. */
  value: string;
  /** Shown on the button: the client's name, or text saved before clients were picked. */
  text: string;
  /** `undefined` while loading. */
  clients: Client[] | undefined;
  /** An empty id and name when cleared. */
  onChange: (client: { id: string; name: string }) => void;
  placeholder?: string;
  /** Offers "No company" for a field that can be left empty. */
  clearable?: boolean;
  "aria-label"?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
  "aria-describedby"?: string;
};

/**
 * Type-to-search client. When nothing matches, offers to create a client with
 * the typed name, then picks it.
 */
export function ClientPicker({
  value,
  text,
  clients,
  onChange,
  placeholder = "Select company",
  clearable = false,
  ...aria
}: ClientPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const typed = query.trim();

  const matches = useMemo(() => {
    const words = typed.toLowerCase().split(/\s+/);
    return (clients ?? [])
      .filter((client) => client.status === "active")
      .filter((client) => {
        const name = client.name.toLowerCase();
        return words.every((word) => name.includes(word));
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [clients, typed]);

  function select(client: { id: string; name: string }) {
    onChange(client);
    setOpen(false);
    setQuery("");
  }

  function startAdding() {
    setOpen(false);
    setAdding(true);
  }

  return (
    <>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            {...aria}
            aria-label={
              aria["aria-label"]
                ? `${aria["aria-label"]}: ${text || placeholder}`
                : undefined
            }
            className="w-full justify-between px-3 font-normal"
          >
            <span className={cn("truncate", !text && "text-muted-foreground")}>
              {text || placeholder}
            </span>
            <ChevronsUpDown className="opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Type to find a client"
              value={query}
              onValueChange={setQuery}
              onKeyDown={(event) => {
                // Nothing to pick, so Enter goes on to the new client.
                if (
                  event.key === "Enter" &&
                  !event.nativeEvent.isComposing &&
                  clients !== undefined &&
                  typed &&
                  matches.length === 0
                ) {
                  event.preventDefault();
                  startAdding();
                }
              }}
            />
            <CommandList className="max-h-60">
              {clearable && text && !typed ? (
                <CommandItem
                  value="none"
                  onSelect={() => select({ id: "", name: "" })}
                >
                  <X className="size-4" />
                  <span className="text-muted-foreground">No company</span>
                </CommandItem>
              ) : null}
              {matches.map((client) => (
                <CommandItem
                  key={client.id}
                  value={client.id}
                  onSelect={() => select({ id: client.id, name: client.name })}
                >
                  <Check
                    className={cn(
                      "size-4",
                      client.id === value ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <span className="truncate">{client.name}</span>
                </CommandItem>
              ))}
            </CommandList>
            {matches.length === 0 ? (
              <div className="flex flex-col gap-2 p-3 text-sm">
                {clients === undefined ? (
                  <p className="text-muted-foreground">Loading clients…</p>
                ) : (
                  <>
                    <p className="text-muted-foreground">
                      {typed ? (
                        <>
                          No client{" "}
                          <span className="text-foreground">{typed}</span>.
                        </>
                      ) : (
                        "No active clients yet."
                      )}
                    </p>
                    <Button type="button" size="sm" onClick={startAdding}>
                      <Plus />
                      <span className="truncate">
                        {typed ? `New client ${typed}` : "New client"}
                      </span>
                    </Button>
                  </>
                )}
              </div>
            ) : null}
          </Command>
        </PopoverContent>
      </Popover>

      {adding ? (
        <AddClientDialog
          initialName={typed}
          onClose={() => {
            setAdding(false);
            setQuery("");
          }}
          onCreated={select}
        />
      ) : null}
    </>
  );
}
