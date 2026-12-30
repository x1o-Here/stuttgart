import { ApiError } from "@/lib/api-client";

/**
 * The message to show when an action fails: ours or the server's when it was
 * written for people, otherwise `fallback`. Technical errors (Firebase codes,
 * TypeErrors, "Internal server error") never reach the screen.
 */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const unhelpful =
      (error.status ?? 0) >= 500 || error.message.startsWith("Request failed");
    return unhelpful ? fallback : error.message;
  }
  // Plain Errors are thrown on purpose by our own code; subclasses aren't.
  if (error instanceof Error && error.constructor === Error) {
    return error.message;
  }
  return fallback;
}
