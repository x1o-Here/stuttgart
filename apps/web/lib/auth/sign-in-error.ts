import { FirebaseError } from "firebase/app";

export const authCode = (error: unknown) =>
  error instanceof FirebaseError ? error.code : "";

/** Problems that say nothing about the email or password. */
const COMMON: Record<string, string> = {
  "auth/network-request-failed":
    "Can’t reach the sign-in service. Check your internet connection and try again.",
  "auth/too-many-requests":
    "Too many attempts. Wait a few minutes, then try again.",
  "auth/user-disabled": "This account has been removed. Ask an admin.",
};

const WRONG_DETAILS = new Set([
  "auth/invalid-credential",
  "auth/wrong-password",
  "auth/user-not-found",
  "auth/invalid-email",
]);

/** Why signing in with an email and password failed. */
export function signInError(error: unknown): string {
  const code = authCode(error);
  if (WRONG_DETAILS.has(code)) {
    return "Wrong email or password. If you’ve forgotten it, use “Forgot password?”.";
  }
  return COMMON[code] ?? "Couldn’t sign in. Please try again.";
}

/** Why signing in with Google failed; empty when the person closed the window. */
export function googleSignInError(error: unknown): string {
  const code = authCode(error);
  if (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request"
  ) {
    return "";
  }
  if (code === "auth/popup-blocked") {
    return "Your browser blocked the Google window. Allow pop-ups for this site and try again.";
  }
  return COMMON[code] ?? "Couldn’t sign in with Google. Please try again.";
}

/** Why the reset email couldn't be sent; empty when it should look sent. */
export function passwordResetError(error: unknown): string {
  const code = authCode(error);
  // Saying "no such account" would tell strangers who has one.
  if (code === "auth/user-not-found") return "";
  if (code === "auth/invalid-email") return "Enter a valid email address.";
  return COMMON[code] ?? "Couldn’t send the email. Please try again.";
}
