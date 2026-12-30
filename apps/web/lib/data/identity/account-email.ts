import axios from "axios";
import { auth } from "@/lib/firebase/firebase-client";
import type { AccountEmailKind } from "@/lib/server/account-email";

/**
 * Emails a user a link to set their password ("reset"), or the same with a
 * welcome ("welcome"). Admins and managers only. Throws with a message to show.
 */
export async function sendAccountEmail(email: string, kind: AccountEmailKind) {
  const token = await auth.currentUser?.getIdToken();
  try {
    await axios.post(
      "/api/users/send-reset-link",
      { email, kind },
      { headers: { Authorization: `Bearer ${token}` } },
    );
  } catch (error) {
    const reason = axios.isAxiosError(error) && error.response?.data?.error;
    throw new Error(
      typeof reason === "string"
        ? reason
        : "Can’t reach the server. Check your connection.",
    );
  }
}
