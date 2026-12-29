"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import z from "zod";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { OptionalMark } from "@/components/shared/optional-mark";
import {
  RuledDialogFooter,
  RuledDialogHeader,
  RuledDialogSection,
  ruledDialogContentClass,
} from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/auth-context";
import { useGuardedDialog } from "@/hooks/use-guarded-dialog";
import { errorMessage } from "@/lib/helpers/error-message";
import { notifySuccess } from "@/lib/helpers/notify";
import { useLookupStore } from "@/stores/use-lookup-store";

const vehicleSchema = z.object({
  name: z.string().trim().min(1, "Vehicle number is required"),
  description: z.string().trim().optional(),
});

type VehicleFormValues = z.infer<typeof vehicleSchema>;

export type VehicleRow = {
  id: string;
  name: string;
  description: string;
};

interface VehicleFormDialogProps {
  /** Omit to create a new vehicle. */
  vehicle?: VehicleRow;
  /** Edit trigger style: "icon" for table rows (default), "button" for headers. */
  triggerVariant?: "icon" | "button";
  /**
   * Controlled mode (e.g. opened from the invoice vehicle picker): no
   * trigger button is rendered.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Prefills the vehicle number when creating. */
  initialName?: string;
  /** Called with the saved vehicle number. */
  onSaved?: (name: string) => void;
}

export default function VehicleFormDialog({
  vehicle,
  triggerVariant = "icon",
  open: controlledOpen,
  onOpenChange,
  initialName = "",
  onSaved,
}: VehicleFormDialogProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { user, activeCompany } = useAuth();
  const createItem = useLookupStore((s) => s.createItem);
  const updateItem = useLookupStore((s) => s.updateItem);
  const vehicles = useLookupStore((s) => s.vehicles);

  const isEdit = !!vehicle;
  const formId = isEdit ? `vehicle-form-${vehicle.id}` : "vehicle-form-new";

  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: { name: "", description: "" },
  });
  const guard = useGuardedDialog({
    isDirty: form.formState.isDirty,
    busy: isSubmitting,
    open,
    onOpenChange: setOpen,
  });

  useEffect(() => {
    if (open) {
      setError("");
      form.reset({
        name: vehicle?.name ?? initialName,
        description: vehicle?.description ?? "",
      });
    }
  }, [open, vehicle, form, initialName]);

  async function onSubmit(data: VehicleFormValues) {
    if (!activeCompany || !user || isSubmitting) return;

    const name = data.name.trim();
    const description = data.description?.trim() ?? "";

    const duplicate = vehicles.some(
      (v) =>
        v.id !== vehicle?.id &&
        v.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      form.setError("name", { message: "This vehicle number already exists" });
      return;
    }

    if (
      isEdit &&
      name === vehicle.name &&
      description === (vehicle.description ?? "")
    ) {
      setOpen(false);
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");
      if (isEdit) {
        await updateItem(activeCompany, user.uid, "vehicles", vehicle.id, {
          name,
          description,
        });
      } else {
        await createItem(activeCompany, user.uid, "vehicles", {
          name,
          description,
        });
      }
      form.reset();
      setOpen(false);
      onSaved?.(name);
      notifySuccess(`Vehicle ${isEdit ? "saved" : "added"} · ${name}`);
    } catch (err) {
      console.error(`Failed to ${isEdit ? "update" : "create"} vehicle`, err);
      setError(
        errorMessage(err, "Couldn’t save the vehicle. Please try again."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const watchedName = form.watch("name")?.trim();

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      {isControlled ? null : (
        <DialogTrigger asChild>
          {isEdit ? (
            triggerVariant === "button" ? (
              <Button variant="outline">
                <Pencil />
                Edit details
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${vehicle.name}`}
                className="text-muted-foreground hover:text-foreground"
                onClick={(event) => event.stopPropagation()}
              >
                <Pencil />
              </Button>
            )
          ) : (
            <Button>
              <Plus />
              New vehicle
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent
        {...guard.contentProps}
        className={`${ruledDialogContentClass} sm:max-w-lg`}
        onClick={(event) => event.stopPropagation()}
      >
        <RuledDialogHeader
          eyebrow={isEdit ? `Fleet · ${vehicle.name}` : "Fleet · New vehicle"}
          lead={isEdit ? "Edit" : "Register a"}
          title={isEdit ? "vehicle." : "vehicle."}
          description="The vehicle number is what you pick when recording a transaction."
        />
        <form
          id={formId}
          onSubmit={(event) => {
            // Opened inside another form's dialog: don't submit that form too.
            event.stopPropagation();
            void form.handleSubmit(onSubmit)(event);
          }}
        >
          <FieldGroup className="gap-0">
            <RuledDialogSection label="01 / Identification">
              <Controller
                name="name"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className="sm:col-span-2"
                  >
                    <FieldLabel htmlFor={`${formId}-name`}>
                      Vehicle number
                    </FieldLabel>
                    <Input
                      {...field}
                      id={`${formId}-name`}
                      aria-invalid={fieldState.invalid}
                      placeholder="e.g. LB-1234"
                      autoComplete="off"
                      className="font-mono"
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name="description"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className="sm:col-span-2"
                  >
                    <FieldLabel htmlFor={`${formId}-description`}>
                      Description <OptionalMark />
                    </FieldLabel>
                    <Textarea
                      {...field}
                      id={`${formId}-description`}
                      aria-invalid={fieldState.invalid}
                      placeholder="e.g. 20ft lorry, Isuzu Elf"
                      rows={3}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </RuledDialogSection>
          </FieldGroup>
        </form>
        <RuledDialogFooter
          error={error}
          summary={
            watchedName
              ? `${isEdit ? "Saves" : "Adds"} ${watchedName} to the fleet`
              : "Enter a vehicle number"
          }
        >
          <Button
            type="button"
            variant="ghost"
            disabled={isSubmitting}
            onClick={guard.requestClose}
          >
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : isEdit ? "Save changes" : "Add vehicle"}
          </Button>
        </RuledDialogFooter>
      </DialogContent>
      <ConfirmationDialog {...guard.confirm} />
    </Dialog>
  );
}
