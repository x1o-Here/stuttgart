"use client";

import { Controller, type UseFormReturn } from "react-hook-form";
import { OptionalMark } from "@/components/shared/optional-mark";
import { RuledDialogSection } from "@/components/shared/ruled-dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { FormSchema } from "./create-modal";

/** Employee roles are only ever shown by their full name. */
export const hasShortName = (entityLabel: string) =>
  entityLabel !== "Employee Role";

type LookupFormFieldsProps = {
  form: UseFormReturn<FormSchema>;
  entityLabel: string;
  idPrefix: string;
  formError?: string;
  onEdit?: () => void;
};

const PLACEHOLDERS: Record<string, { name: string; short?: string }> = {
  "Account Type": { name: "Bank", short: "BNK" },
  Department: { name: "Operations", short: "OPS" },
  "Supplier Type": { name: "Fuel", short: "FUL" },
  // Driver is built in, so it can't be the example.
  "Employee Role": { name: "Mechanic" },
};

/** Name + short name section shared by the create and update lookup modals. */
export function LookupFormFields({
  form,
  entityLabel,
  idPrefix,
  formError,
  onEdit,
}: LookupFormFieldsProps) {
  return (
    <RuledDialogSection
      label="01 / Entry"
      className={
        hasShortName(entityLabel) ? "sm:grid-cols-[1fr_11rem]" : undefined
      }
    >
      <Controller
        name="name"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field
            data-invalid={fieldState.invalid}
            className={hasShortName(entityLabel) ? undefined : "sm:col-span-2"}
          >
            <FieldLabel htmlFor={`${idPrefix}-name`}>Name</FieldLabel>
            <Input
              {...field}
              id={`${idPrefix}-name`}
              aria-invalid={fieldState.invalid}
              placeholder={`e.g. ${PLACEHOLDERS[entityLabel]?.name ?? "Bank"}`}
              autoComplete="off"
              onChange={(event) => {
                field.onChange(event);
                onEdit?.();
              }}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      {hasShortName(entityLabel) ? (
        <Controller
          name="shortForm"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${idPrefix}-short`}>
                Short name <OptionalMark />
              </FieldLabel>
              <Input
                {...field}
                id={`${idPrefix}-short`}
                aria-invalid={fieldState.invalid}
                placeholder={PLACEHOLDERS[entityLabel]?.short ?? "BNK"}
                autoComplete="off"
                className="font-mono"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      ) : null}
      {entityLabel === "Department" ? (
        <p className="text-xs text-muted-foreground sm:col-span-2">
          The dashboard’s transactions show the short name instead of the full
          one.
        </p>
      ) : null}
      {formError ? (
        <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive sm:col-span-2">
          {formError}
        </p>
      ) : null}
    </RuledDialogSection>
  );
}
