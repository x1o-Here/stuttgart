"use client";

import { sendPasswordResetEmail } from "firebase/auth";
import { type FormEvent, useState } from "react";
import {
  RuledDialogFooter,
  RuledDialogHeader,
  ruledDialogContentClass,
} from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { keepOpenOnOutsideClick } from "@/hooks/use-guarded-dialog";
import { passwordResetError } from "@/lib/auth/sign-in-error";
import { auth } from "@/lib/firebase/firebase-client";

/** "Forgot password?" on the sign-in page: emails a link to set a new one. */
export function ForgotPasswordDialog({
  getEmail,
}: {
  /** What's typed in the sign-in form, to start from. */
  getEmail: () => string;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");

  async function send(event: FormEvent) {
    event.preventDefault();
    // This sits inside the sign-in form, which would submit as well.
    event.stopPropagation();
    const address = email.trim();
    if (!address) {
      setError("Enter your email address.");
      return;
    }
    setSending(true);
    setError("");
    let problem = "";
    try {
      await sendPasswordResetEmail(auth, address);
    } catch (err) {
      console.error("Failed to send the password reset", err);
      problem = passwordResetError(err);
    }
    setSending(false);
    if (problem) setError(problem);
    else setSentTo(address);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (sending) return;
        if (next) {
          setEmail(getEmail());
          setSentTo("");
          setError("");
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="link"
          className="h-auto p-0 text-sm font-normal"
        >
          Forgot password?
        </Button>
      </DialogTrigger>
      <DialogContent
        {...keepOpenOnOutsideClick}
        className={`${ruledDialogContentClass} sm:max-w-md`}
      >
        <RuledDialogHeader
          eyebrow="Sign in · Password"
          lead={sentTo ? "Check your" : "Reset your"}
          title={sentTo ? "email." : "password."}
          description={
            sentTo
              ? `If ${sentTo} has an account, a link to set a new password is on its way. It can take a few minutes. Check your spam folder too.`
              : "We’ll email you a link to set a new password."
          }
        />
        {sentTo ? null : (
          <form
            id="forgot-password-form"
            noValidate
            onSubmit={(event) => void send(event)}
            className="flex flex-col gap-2 px-6 py-5"
          >
            <Label htmlFor="forgot-email">Email</Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </form>
        )}
        <RuledDialogFooter error={error}>
          {sentTo ? (
            <Button type="button" onClick={() => setOpen(false)}>
              Done
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                disabled={sending}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="forgot-password-form"
                disabled={sending}
              >
                {sending ? "Sending…" : "Send reset link"}
              </Button>
            </>
          )}
        </RuledDialogFooter>
      </DialogContent>
    </Dialog>
  );
}
