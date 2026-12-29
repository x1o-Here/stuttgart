"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { QuickAddLookupDialog } from "@/components/shared/quick-add-lookup-dialog";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type IdentityValues = { name: string; accountType: string };

/** Name and type of an account; sits inside a `<Form>` with those two fields. */
export function AccountIdentityFields({
  typeNames,
}: {
  /** Account types to choose from. */
  typeNames: string[];
}) {
  const form = useFormContext<IdentityValues>();
  const [addingType, setAddingType] = useState(false);

  return (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>Account name</FormLabel>
            <FormControl>
              <Input
                type="text"
                placeholder="e.g. Cash in hand, BOC current account"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="accountType"
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>Account type</FormLabel>
            <Select
              onValueChange={(value) => {
                if (value === "__new__") {
                  setAddingType(true);
                  return;
                }

                field.onChange(value);
              }}
              value={field.value}
            >
              <FormControl>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select an account type" />
                </SelectTrigger>
              </FormControl>
              <SelectContent position="popper" side="bottom">
                {typeNames.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
                <SelectItem value="__new__">
                  <Plus />
                  New account type
                </SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <QuickAddLookupDialog
        collectionKey="account-types"
        entityLabel="Account type"
        open={addingType}
        onOpenChange={setAddingType}
        onCreated={(name) =>
          form.setValue("accountType", name, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
      />
    </>
  );
}
