"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { DRIVER_ROLE_NAME } from "@stuttgart/shared/constants/client-account";
import {
  type EmployeeInput,
  employeeInputSchema,
} from "@stuttgart/shared/schemas/employees";
import { Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import {
  RuledDialogFooter,
  RuledDialogHeader,
  RuledDialogSection,
  ruledDialogContentClass,
} from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import {
  Form,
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
import { useAuth } from "@/contexts/auth-context";
import { useGuardedDialog } from "@/hooks/use-guarded-dialog";
import { ApiError } from "@/lib/api-client";
import {
  createEmployee,
  type Employee,
  updateEmployee,
} from "@/lib/data/employees";
import { notifySuccess } from "@/lib/helpers/notify";
import { useLookupStore } from "@/stores/use-lookup-store";

/**
 * Add an employee, or (with `employee`) edit their number, name and role.
 * `forDriver` starts a new one with the Driver role, from a small button.
 */
export function EmployeeDialog({
  employee,
  forDriver = false,
}: {
  employee?: Employee;
  forDriver?: boolean;
}) {
  const isEdit = !!employee;
  const { activeCompany } = useAuth();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formId = isEdit ? `employee-form-${employee.id}` : "employee-form-new";

  const roles = useLookupStore((s) => s.employeeRoles);
  const form = useForm<EmployeeInput>({
    resolver: zodResolver(employeeInputSchema),
    defaultValues: { employeeNo: "", name: "", role: "" },
  });
  const guard = useGuardedDialog({
    isDirty: form.formState.isDirty,
    busy: saving,
    open,
    onOpenChange: setOpen,
  });

  useEffect(() => {
    if (open) {
      form.reset({
        employeeNo: employee?.employeeNo ?? "",
        name: employee?.name ?? "",
        role: employee?.role ?? (forDriver ? DRIVER_ROLE_NAME : ""),
      });
      setError(null);
    }
  }, [open, employee, forDriver, form]);

  async function onSubmit(data: EmployeeInput) {
    if (!activeCompany) return;
    setSaving(true);
    setError(null);
    try {
      if (isEdit) {
        await updateEmployee(activeCompany, employee.id, data);
      } else {
        await createEmployee(activeCompany, data);
      }
      setOpen(false);
      notifySuccess(
        `Employee ${isEdit ? "saved" : "created"} · ${data.name.trim()}`,
      );
    } catch (err) {
      console.error("Failed to save employee", err);
      setError(
        err instanceof ApiError
          ? err.message
          : "Couldn’t save the employee. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  const name = form.watch("name")?.trim();

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger asChild>
        {isEdit ? (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit ${employee.name}`}
            className="text-muted-foreground hover:text-foreground"
          >
            <Pencil />
          </Button>
        ) : (
          <Button
            size={forDriver ? "sm" : "default"}
            variant={forDriver ? "outline" : "default"}
          >
            <Plus />
            New employee
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        {...guard.contentProps}
        className={`${ruledDialogContentClass} sm:max-w-lg`}
      >
        <RuledDialogHeader
          eyebrow={
            isEdit
              ? `Employees · ${employee.employeeNo}`
              : "Employees · New employee"
          }
          lead={isEdit ? "Edit" : "New"}
          title="employee."
          description={
            isEdit
              ? "Renaming the employee also renames their EMP_ account."
              : "Also opens an EMP_ account for them, and the company’s EPF and ETF accounts if they don’t exist yet."
          }
        />
        <Form {...form}>
          <form id={formId} onSubmit={form.handleSubmit(onSubmit)}>
            <RuledDialogSection label="01 / Employee">
              <FormField
                control={form.control}
                name="employeeNo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Employee number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="E001"
                        className="font-mono"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {roleNames(roles, field.value).map((name) => (
                          <SelectItem key={name} value={name}>
                            {name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Manage roles in{" "}
                      <Link
                        href="/settings/employee-roles"
                        className="underline underline-offset-4"
                      >
                        Settings
                      </Link>
                      .
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Nimal Perera" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {error && (
                <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive sm:col-span-2">
                  {error}
                </p>
              )}
            </RuledDialogSection>
          </form>
        </Form>
        <RuledDialogFooter
          summary={
            name
              ? isEdit
                ? `Saves ${name}`
                : `Opens account “EMP_${name}”`
              : "Name the employee to continue"
          }
        >
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={guard.requestClose}
          >
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={saving}>
            {saving ? "Saving…" : isEdit ? "Save changes" : "Create employee"}
          </Button>
        </RuledDialogFooter>
      </DialogContent>
      <ConfirmationDialog {...guard.confirm} />
    </Dialog>
  );
}

/** Listed roles, Driver first, plus the employee's current role if it's no longer listed. */
function roleNames(
  roles: { name: string; isSystem?: boolean }[],
  current: string,
) {
  const names = [...roles]
    .sort(
      (a, b) =>
        Number(!!b.isSystem) - Number(!!a.isSystem) ||
        a.name.localeCompare(b.name),
    )
    .map((r) => r.name);
  return current && !names.includes(current) ? [...names, current] : names;
}
