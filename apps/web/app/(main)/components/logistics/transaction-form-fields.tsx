"use client";

import { ArrowRight, Plus } from "lucide-react";
import { useState } from "react";
import { Controller, type UseFormReturn, useWatch } from "react-hook-form";
import z from "zod";
import { AccountSelect } from "@/components/shared/account-select";
import CalendarPopover from "@/components/shared/calendar-popover";
import { OptionalMark } from "@/components/shared/optional-mark";
import { QuickAddLookupDialog } from "@/components/shared/quick-add-lookup-dialog";
import { SectionLabel } from "@/components/shared/ruled-dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAccountsContext } from "@/contexts/useAccountsContext";
import { useLookupStore } from "@/stores/use-lookup-store";
import VehicleFormDialog from "../../fleet/components/vehicle-form-dialog";

export const transactionFormSchema = z
  .object({
    date: z.date(),
    description: z.string().min(1, "Description is required"),
    department: z.string().min(1, "Department is required"),
    vehicle: z.string().optional(),
    /** Empty (null) means no voucher, which the ledger stores as 0. */
    voucherNo: z
      .number("Enter a number")
      .int("Enter a whole number")
      .min(0, "Enter a number above 0")
      .max(999_999_999, "Enter at most 9 digits")
      .nullable()
      .transform((value) => value ?? 0),
    creditingAccount: z.string().min(1, "To Account is required"),
    debitingAccount: z.string().min(1, "From Account is required"),
    amount: z
      .number("Enter an amount above 0")
      .refine(
        (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-4,
        {
          message: "Use at most 2 decimal places",
        },
      )
      .nullable()
      .transform((value, ctx) => {
        if (value !== null && value > 0) return value;
        ctx.addIssue({ code: "custom", message: "Enter an amount above 0" });
        return z.NEVER;
      }),
  })
  .refine((data) => data.creditingAccount !== data.debitingAccount, {
    path: ["creditingAccount"],
    message: "Choose two different accounts",
    // Also checked while other fields are still wrong.
    when: ({ value }) => {
      const { creditingAccount, debitingAccount } = value as Record<
        string,
        unknown
      >;
      return !!creditingAccount && !!debitingAccount;
    },
  });

/** What the form holds while it's being typed: empty numbers are null. */
export type TransactionFormInput = z.input<typeof transactionFormSchema>;
/** What a checked form saves. */
export type TransactionFormValues = z.output<typeof transactionFormSchema>;

/**
 * What a number box holds: null when empty (so no 0 appears in it), NaN when
 * the text isn't a number yet, such as "12e".
 */
const typedNumber = ({ value, validity }: HTMLInputElement) => {
  if (validity.badInput) return Number.NaN;
  return value === "" ? null : Number(value);
};
const shownNumber = (value: number | null) =>
  value === null || Number.isNaN(value) ? "" : value;

type TransactionFormProps = {
  form: UseFormReturn<TransactionFormInput, unknown, TransactionFormValues>;
};

/** Mono footer summary, e.g. "LKR 48,250.00 · Cash → Fuel"; null until complete. */
export function useTransactionSummary({ form }: TransactionFormProps) {
  const { accounts } = useAccountsContext();
  // useWatch, not form.watch: the React Compiler caches form.watch's result.
  const [amount, debitId, creditId] = useWatch({
    control: form.control,
    name: ["amount", "debitingAccount", "creditingAccount"],
  });
  const debitName = accounts.find((a) => a.id === debitId)?.name;
  const creditName = accounts.find((a) => a.id === creditId)?.name;
  if (!debitName || !creditName || !amount || !(amount > 0)) return null;

  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "LKR",
  }).format(amount);
  return `${formatted} · ${debitName} → ${creditName}`;
}

/** The three ruled sections shared by the add and edit transaction dialogs. */
export function TransactionFormSections({ form }: TransactionFormProps) {
  const { accounts } = useAccountsContext();
  const [adding, setAdding] = useState<"department" | "vehicle" | null>(null);
  const departments = useLookupStore((state) => state.departments);
  const vehicles = useLookupStore((state) => state.vehicles);

  return (
    <>
      <section className="grid gap-4 border-b px-6 py-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <SectionLabel>01 / Details</SectionLabel>
        </div>
        <Controller
          name="date"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="date">Date</FieldLabel>
              <CalendarPopover
                value={field.value}
                onChange={(date) => {
                  if (date) field.onChange(date);
                }}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="voucherNo"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="voucherNo">
                Voucher No <OptionalMark />
              </FieldLabel>
              <Input
                id="voucherNo"
                type="number"
                inputMode="numeric"
                className="font-mono tabular-nums"
                {...field}
                value={shownNumber(field.value)}
                onChange={(e) => field.onChange(typedNumber(e.target))}
                placeholder="0001"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="description"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
              <FieldLabel htmlFor="description">Description</FieldLabel>
              <Textarea
                id="description"
                rows={2}
                {...field}
                placeholder="e.g. Diesel refill, Colombo depot"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </section>

      <section className="grid gap-4 border-b px-6 py-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <SectionLabel>02 / Allocation</SectionLabel>
        </div>
        <Controller
          name="department"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="department">Department</FieldLabel>
              <Select
                onValueChange={(value) => {
                  if (value === "__new__") {
                    setAdding("department");
                    return;
                  }

                  field.onChange(value);
                }}
                defaultValue={field.value}
                value={field.value}
              >
                <SelectTrigger
                  id="department"
                  className="w-full"
                  aria-invalid={fieldState.invalid}
                >
                  <SelectValue placeholder="Select a department" />
                </SelectTrigger>
                <SelectContent position="popper" side="bottom">
                  {departments.map((department) => (
                    <SelectItem key={department.id} value={department.name}>
                      {department.name}
                    </SelectItem>
                  ))}
                  <SelectItem value="__new__">
                    <Plus className="mr-2 h-4 w-4" />
                    New department
                  </SelectItem>
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="vehicle"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="vehicle">
                Vehicle <OptionalMark />
              </FieldLabel>
              <Select
                onValueChange={(value) => {
                  if (value === "__new__") {
                    setAdding("vehicle");
                    return;
                  }

                  field.onChange(value === "__none__" ? "" : value);
                }}
                defaultValue={field.value}
                value={field.value || undefined}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a vehicle" />
                </SelectTrigger>
                <SelectContent position="popper" side="bottom">
                  <SelectItem value="__none__">No vehicle</SelectItem>
                  {vehicles.map((vehicle) => (
                    <SelectItem key={vehicle.id} value={vehicle.name}>
                      {vehicle.name}
                    </SelectItem>
                  ))}
                  <SelectItem value="__new__">
                    <Plus className="mr-2 h-4 w-4" />
                    New vehicle
                  </SelectItem>
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <QuickAddLookupDialog
          collectionKey="departments"
          entityLabel="Department"
          open={adding === "department"}
          onOpenChange={(open) => setAdding(open ? "department" : null)}
          onCreated={(name) =>
            form.setValue("department", name, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        />
        <VehicleFormDialog
          open={adding === "vehicle"}
          onOpenChange={(open) => setAdding(open ? "vehicle" : null)}
          onSaved={(name) =>
            form.setValue("vehicle", name, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        />
      </section>

      <section className="flex flex-col gap-4 px-6 py-5">
        <SectionLabel>03 / Money flow</SectionLabel>
        <div className="grid items-start gap-3 sm:grid-cols-[1fr_auto_1fr]">
          <Controller
            name="debitingAccount"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid} className="min-w-0">
                <FieldLabel htmlFor="debitingAccount">From Account</FieldLabel>
                <AccountSelect
                  id="debitingAccount"
                  name={field.name}
                  value={field.value}
                  onValueChange={(id) => {
                    field.onChange(id);
                    // "Choose two different accounts" shows on the other box.
                    if (form.formState.isSubmitted) {
                      void form.trigger("creditingAccount");
                    }
                  }}
                  accounts={accounts}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
          <div
            aria-hidden="true"
            className="mt-[31px] hidden size-9 items-center justify-center rounded-md border text-muted-foreground sm:flex"
          >
            <ArrowRight className="size-4" />
          </div>
          <Controller
            name="creditingAccount"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid} className="min-w-0">
                <FieldLabel htmlFor="creditingAccount">To Account</FieldLabel>
                <AccountSelect
                  id="creditingAccount"
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  accounts={accounts}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <Controller
          name="amount"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="amount">Amount</FieldLabel>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs text-muted-foreground">
                  LKR
                </span>
                <Input
                  id="amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  className="h-12 pl-12 font-mono text-2xl font-light tabular-nums md:text-2xl"
                  {...field}
                  value={shownNumber(field.value)}
                  onChange={(e) => field.onChange(typedNumber(e.target))}
                  placeholder="0.00"
                />
              </div>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </section>
    </>
  );
}
