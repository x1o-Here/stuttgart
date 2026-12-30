"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { userCreateSchema } from "@stuttgart/shared/schemas/identity";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type z from "zod";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { FormError } from "@/components/shared/form-error";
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
import { Select, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/auth-context";
import { keepOpenOnOutsideClick } from "@/hooks/use-guarded-dialog";
import { createUser } from "@/lib/data/identity";
import { errorMessage } from "@/lib/helpers/error-message";
import { notifySuccess } from "@/lib/helpers/notify";
import {
  COMPANIES_FAILED,
  CompanyMultiSelect,
  RoleOptions,
  useCompanyOptions,
} from "./access-fields";

/** Same rules the server checks (packages/shared). */
const formSchema = userCreateSchema;

type FormOutput = z.infer<typeof formSchema>;

export default function AddUserDialog({
  onCreated,
  onInviteFailed,
}: {
  onCreated?: () => void;
  /** The user was created, but the email with their password link wasn't sent. */
  onInviteFailed: (user: { username: string; email: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const {
    options: companyOptions,
    loading: companiesLoading,
    failed: companiesFailed,
  } = useCompanyOptions(open);
  const { user: currentUser, role: currentRole } = useAuth();

  const form = useForm<FormOutput>({
    defaultValues: {
      username: "",
      email: "",
      companies: [],
      role: "general",
    },
    resolver: zodResolver(formSchema),
    mode: "onSubmit",
  });

  async function onSubmit(data: FormOutput) {
    try {
      setIsSubmitting(true);

      const { emailFailed } = await createUser({
        data,
        currentUser,
      });
      onCreated?.();
      form.reset();
      setOpen(false);
      if (emailFailed) {
        onInviteFailed({ username: data.username, email: data.email });
        return;
      }
      notifySuccess(`User created · invitation sent to ${data.email}`);
    } catch (error) {
      console.error("Failed to add user or send email", error);

      form.setError("root", {
        message: errorMessage(
          error,
          "Couldn’t create the user. Please try again.",
        ),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCancel() {
    if (isSubmitting) return;
    if (form.formState.isDirty) {
      setConfirmClose(true);
    } else {
      form.reset();
      setOpen(false);
    }
  }

  const rootError = form.formState.errors.root?.message;
  const watchedEmail = form.watch("email")?.trim();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setOpen(true);
          return;
        }
        handleCancel();
      }}
    >
      <Form {...form}>
        <DialogTrigger asChild>
          <Button>
            <Plus />
            New user
          </Button>
        </DialogTrigger>
        <DialogContent
          {...keepOpenOnOutsideClick}
          className={`${ruledDialogContentClass} sm:max-w-lg`}
        >
          <RuledDialogHeader
            eyebrow="Administration · Users"
            lead="New"
            title="user."
            description="They get an email with a link to set their own password."
          />
          <form id="add-user-form" onSubmit={form.handleSubmit(onSubmit)}>
            <RuledDialogSection label="01 / Person">
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        placeholder="johndoe"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="user@company.com"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </RuledDialogSection>

            <RuledDialogSection label="02 / Access">
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Role</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a role" />
                        </SelectTrigger>
                      </FormControl>
                      <RoleOptions canPickAdmin={currentRole === "admin"} />
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="companies"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Companies</FormLabel>
                    <FormControl>
                      <CompanyMultiSelect
                        value={field.value}
                        onChange={field.onChange}
                        options={companyOptions}
                        loading={companiesLoading}
                      />
                    </FormControl>
                    <FormError
                      message={companiesFailed ? COMPANIES_FAILED : ""}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </RuledDialogSection>
          </form>
          <RuledDialogFooter
            error={rootError}
            summary={
              watchedEmail
                ? `Sends an invite to ${watchedEmail}`
                : "Enter an email to send the invite"
            }
          >
            <Button
              type="button"
              variant="ghost"
              onClick={handleCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="add-user-form"
              disabled={isSubmitting || companiesLoading}
            >
              {isSubmitting ? "Creating…" : "Create user"}
            </Button>
          </RuledDialogFooter>
        </DialogContent>

        <ConfirmationDialog
          open={confirmClose}
          onOpenChange={setConfirmClose}
          onConfirm={() => {
            form.reset();
            setConfirmClose(false);
            setOpen(false);
          }}
        />
      </Form>
    </Dialog>
  );
}
