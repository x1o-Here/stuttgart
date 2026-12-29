import Link from "next/link";
import { toast } from "sonner";

/**
 * Confirms a finished action ("Transaction recorded · LKR 48,250.00"). Call it
 * after the dialog closes. Pass `href` to offer an "Open" link to the record.
 * Failures don't belong here: show those inside the dialog, next to the form.
 */
export function notifySuccess(message: string, href?: string) {
  const id = toast.success(message, {
    action: href ? (
      <Link
        href={href}
        className="ml-auto shrink-0 text-sm underline underline-offset-4"
        onClick={() => toast.dismiss(id)}
      >
        Open
      </Link>
    ) : undefined,
  });
}

/** For a failure on a page with no dialog open to show it in. */
export function notifyError(message: string) {
  toast.error(message, { duration: 10_000 });
}

/** Link to a record that was just created, when the server returned its id. */
export function createdHref(base: string, created: unknown) {
  const id =
    typeof created === "object" && created !== null && "id" in created
      ? created.id
      : undefined;
  return typeof id === "string" ? `${base}/${id}` : undefined;
}

export const lkr = (value: number) =>
  `LKR ${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
