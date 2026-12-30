import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ACCOUNT_EMAIL_KINDS,
  sendAccountEmail,
} from "@/lib/server/account-email";
import { refuseUnlessUserAdmin } from "@/lib/server/require-user-admin";

const bodySchema = z.object({
  email: z.string().trim().email(),
  kind: z.enum(ACCOUNT_EMAIL_KINDS),
});

/** Emails a user the link to set their password. Admins and managers only. */
export async function POST(req: Request) {
  const refusal = await refuseUnlessUserAdmin(req);
  if (refusal) return refusal;

  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  }
  try {
    await sendAccountEmail(body.data.email, body.data.kind);
    return NextResponse.json({ message: "Email sent" });
  } catch (error) {
    // The reason can name internal services, so it stays in the server log.
    console.error("Couldn't send the account email:", error);
    return NextResponse.json(
      { error: "The email couldn’t be sent. Please try again." },
      { status: 500 },
    );
  }
}
