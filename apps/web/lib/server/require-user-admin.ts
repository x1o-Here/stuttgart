import { isUserAdmin } from "@stuttgart/shared/auth/roles";
import type { MeDto } from "@stuttgart/shared/schemas/identity";
import { NextResponse } from "next/server";

const refuse = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

/**
 * For route handlers only admins and managers may call. Returns the refusal
 * to send back, or null when the caller is allowed. apps/server checks the
 * token and knows the current role, so it is asked on every call.
 */
export async function refuseUnlessUserAdmin(
  req: Request,
): Promise<NextResponse | null> {
  const authorization = req.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return refuse("Sign in first.", 401);
  }
  try {
    const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
    const res = await fetch(`${base}/me`, {
      headers: { authorization },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 401) {
      return refuse("Your sign-in has expired. Reload the page.", 401);
    }
    if (res.status !== 403) {
      if (!res.ok) throw new Error(`/me answered ${res.status}`);
      const me = (await res.json()) as MeDto;
      if (isUserAdmin(me.role)) return null;
    }
    return refuse("Only admins and managers can do this.", 403);
  } catch (error) {
    console.error("Couldn't check who is calling:", error);
    return refuse("Couldn’t check your access. Please try again.", 503);
  }
}
