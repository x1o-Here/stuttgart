"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { useClients } from "@/lib/data/clients";

/** An invoice belongs to a client, so picking one is the first step. */
export function NewInvoiceButton() {
  const router = useRouter();
  const { activeCompany } = useAuth();
  const { data, isError } = useClients(activeCompany);
  const [open, setOpen] = useState(false);
  const clients = (data ?? []).filter((client) => client.status === "active");

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Plus />
        New invoice
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="New invoice"
        description="Choose the client to invoice."
        showCloseButton={false}
      >
        <CommandInput placeholder="Which client is this invoice for?" />
        <CommandList className="max-h-96">
          {data === undefined ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              {isError
                ? "Couldn’t load clients. Close this and try again."
                : "Loading clients…"}
            </p>
          ) : clients.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              No active clients.{" "}
              <Link
                href="/clients"
                className="text-foreground underline underline-offset-4"
              >
                Go to Clients
              </Link>
            </p>
          ) : (
            <CommandEmpty>No client matches.</CommandEmpty>
          )}
          {clients.length > 0 ? (
            <CommandGroup heading="Client">
              {clients.map((client) => (
                <CommandItem
                  key={client.id}
                  value={`${client.name} ${client.id}`}
                  onSelect={() =>
                    router.push(`/clients/${client.id}/invoices/new`)
                  }
                >
                  {client.name}
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
        </CommandList>
      </CommandDialog>
    </>
  );
}
