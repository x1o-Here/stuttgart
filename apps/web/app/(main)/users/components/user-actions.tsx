"use client";

import { KeyRound, MoreHorizontal, UserCog, UserX } from "lucide-react";
import { useState } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/auth-context";
import { removeUser } from "@/lib/data/identity";
import { sendAccountEmail } from "@/lib/data/identity/account-email";
import { errorMessage } from "@/lib/helpers/error-message";
import { notifySuccess } from "@/lib/helpers/notify";
import type { UserData } from "./columns";
import { EditAccessDialog } from "./edit-access-dialog";

interface UserActionsProps {
  user: UserData;
  /** Called after the user is changed or removed so the list can reload. */
  onChanged?: () => void;
}

export function UserActions({ user, onChanged }: UserActionsProps) {
  const { user: currentUser, role: currentRole } = useAuth();
  // Same rules as the server.
  const canRemove =
    currentUser?.uid !== user.id &&
    (user.role !== "admin" || currentRole === "admin");
  // Same rules as the server: only admins change admins, or their own companies.
  const canEditAccess =
    currentRole === "admin" ||
    (currentRole === "manager" &&
      user.role !== "admin" &&
      currentUser?.uid !== user.id);
  const [editOpen, setEditOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  async function handleRemove() {
    setRemoveError(null);
    setRemoving(true);
    try {
      await removeUser(user.id);
      setRemoveOpen(false);
      onChanged?.();
      notifySuccess(`User removed · ${user.username || user.email}`);
    } catch (error) {
      console.error("Error removing user:", error);
      setRemoveError(
        errorMessage(error, "Something went wrong. Please try again."),
      );
    } finally {
      setRemoving(false);
    }
  }
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [result, setResult] = useState<
    { ok: true } | { ok: false; message: string } | null
  >(null);

  async function handleResetPassword() {
    setResult(null);
    setLoading(true);
    try {
      await sendAccountEmail(user.email, "reset");
      setResult({ ok: true });
    } catch (error) {
      console.error("Error sending reset email:", error);
      setResult({
        ok: false,
        message: errorMessage(
          error,
          "The email couldn’t be sent. Please try again.",
        ),
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Actions for ${user.username}`}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canEditAccess ? (
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <UserCog />
              Edit access
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            onClick={() => {
              setResult(null);
              setConfirmOpen(true);
            }}
          >
            <KeyRound />
            Send password reset
          </DropdownMenuItem>
          {canRemove ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  setRemoveError(null);
                  setRemoveOpen(true);
                }}
              >
                <UserX />
                Remove user
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      {editOpen ? (
        <EditAccessDialog
          user={user}
          onClose={() => setEditOpen(false)}
          onSaved={onChanged}
        />
      ) : null}

      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={(next) => {
          if (!loading) setConfirmOpen(next);
        }}
        eyebrow={`Access · ${user.username}`}
        lead="Send a"
        title="password reset?"
        description={`A reset link is emailed to ${user.email}. Their current password keeps working until they set a new one.`}
        confirmLabel={
          loading ? "Sending…" : result?.ok ? "Done" : "Send password reset"
        }
        cancelLabel={result?.ok ? "Close" : "Cancel"}
        destructive={false}
        pending={loading}
        keepOpen
        onConfirm={() => {
          if (result?.ok) {
            setConfirmOpen(false);
            return;
          }
          void handleResetPassword();
        }}
      >
        {result ? (
          result.ok ? (
            <p className="rounded-md bg-success-soft px-3 py-2 text-sm text-success">
              Password reset sent to {user.email}.
            </p>
          ) : (
            <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
              {result.message}
            </p>
          )
        ) : null}
      </ConfirmationDialog>

      <ConfirmationDialog
        open={removeOpen}
        onOpenChange={(next) => {
          if (!removing) setRemoveOpen(next);
        }}
        eyebrow={`Access · ${user.username}`}
        lead="Remove"
        title={`${user.username}?`}
        description={`They can no longer sign in, and ${user.email} is freed so a new account can use it. Their audit log history is kept.`}
        confirmLabel={removing ? "Removing…" : "Remove user"}
        pending={removing}
        keepOpen
        onConfirm={() => void handleRemove()}
      >
        {removeError ? (
          <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
            Couldn’t remove the user: {removeError}
          </p>
        ) : null}
      </ConfirmationDialog>
    </>
  );
}
