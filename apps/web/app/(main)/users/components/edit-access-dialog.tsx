"use client";

import type { RoleValue } from "@stuttgart/shared/schemas/identity";
import { type FormEvent, useState } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { FormError } from "@/components/shared/form-error";
import {
  RuledDialogFooter,
  RuledDialogHeader,
  ruledDialogContentClass,
} from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/auth-context";
import { useGuardedDialog } from "@/hooks/use-guarded-dialog";
import { updateUserAccess } from "@/lib/data/identity";
import { errorMessage } from "@/lib/helpers/error-message";
import { notifySuccess } from "@/lib/helpers/notify";
import {
  COMPANIES_FAILED,
  CompanyMultiSelect,
  RoleOptions,
  useCompanyOptions,
} from "./access-fields";
import type { UserData } from "./columns";

type Props = {
  user: UserData;
  onClose: () => void;
  onSaved?: () => void;
};

/** Change a user's role and companies. Render it only while it's open. */
export function EditAccessDialog({ user, onClose, onSaved }: Props) {
  const { user: me, role: myRole, refreshProfile } = useAuth();
  const isMe = me?.uid === user.id;
  const { options, loading, failed } = useCompanyOptions(true);
  const [role, setRole] = useState(user.role);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [needsCompany, setNeedsCompany] = useState(false);

  const active = new Set(options.map((company) => company.id));
  const before = user.companies.filter((id) => active.has(id));
  const companies = picked ?? before;
  /** Inactive companies can't be picked; access to them stays as it is. */
  const inactive = user.companies.flatMap((id, index) =>
    active.has(id) ? [] : (user.companyNames?.[index] ?? id),
  );
  const changed =
    role !== user.role ||
    companies.length !== before.length ||
    companies.some((id) => !before.includes(id));

  const dialog = useGuardedDialog({
    isDirty: changed,
    busy: saving,
    open: true,
    onOpenChange: (open) => {
      if (!open) onClose();
    },
  });

  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (companies.length === 0) {
      setNeedsCompany(true);
      return;
    }
    setSaving(true);
    try {
      await updateUserAccess(user.id, { role: role as RoleValue, companies });
      if (isMe) await refreshProfile();
      onClose();
      onSaved?.();
      notifySuccess(`Access saved · ${user.username}`);
    } catch (err) {
      console.error("Failed to change access", err);
      setError(
        errorMessage(err, "Couldn’t change the access. Please try again."),
      );
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
        <DialogContent
          {...dialog.contentProps}
          className={`${ruledDialogContentClass} sm:max-w-lg`}
        >
          <RuledDialogHeader
            eyebrow={`Access · ${user.email}`}
            lead="Edit access for"
            title={`${user.username}.`}
            description="Changes apply at once. If they’re signed in, they see them after reloading the page."
          />
          <form
            id="edit-access-form"
            onSubmit={(event) => void save(event)}
            className="flex flex-col gap-4 px-6 py-5"
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="access-role">Role</Label>
              <Select value={role} onValueChange={setRole} disabled={isMe}>
                <SelectTrigger id="access-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <RoleOptions canPickAdmin={myRole === "admin"} />
              </Select>
              {isMe ? (
                <p className="text-xs text-muted-foreground">
                  You can’t change your own role. Ask another admin.
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="access-companies">Companies</Label>
              <CompanyMultiSelect
                id="access-companies"
                value={companies}
                onChange={(next) => {
                  setPicked(next);
                  setNeedsCompany(false);
                }}
                options={options}
                loading={loading}
              />
              {needsCompany ? (
                <p role="alert" className="text-sm text-destructive">
                  Choose at least one company.
                </p>
              ) : null}
              {!loading && !failed && inactive.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Also in {inactive.join(", ")} (inactive). That stays as it is.
                </p>
              ) : null}
              <FormError message={failed ? COMPANIES_FAILED : ""} />
            </div>
          </form>
          <RuledDialogFooter
            error={error}
            summary={changed ? "Unsaved changes" : "No changes yet"}
          >
            <Button
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={dialog.requestClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-access-form"
              disabled={saving || loading || failed || !changed}
            >
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </RuledDialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmationDialog {...dialog.confirm} />
    </>
  );
}
