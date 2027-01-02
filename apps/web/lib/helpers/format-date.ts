import { format } from "date-fns";

type DateValue = Date | string | null | undefined;

/** Undefined for missing or invalid dates; the epoch stands for "not set". */
function toValidDate(value: DateValue) {
  if (!value) return undefined;
  const date = typeof value === "string" ? new Date(value) : value;
  return date.getTime() ? date : undefined;
}

/** The date format used across the app, except on printed invoices: "29 Dec 2026"; "–" when unset. */
export function formatDate(value: DateValue) {
  const date = toValidDate(value);
  return date ? format(date, "d MMM yyyy") : "–";
}

/** Dates printed on client invoices: "12/29/2026" (MM/DD/YYYY); "–" when unset. */
export function formatInvoiceDate(value: DateValue) {
  const date = toValidDate(value);
  return date ? format(date, "MM/dd/yyyy") : "–";
}

/** "29 Dec 2026, 2:05 PM"; "–" when unset. */
export function formatDateTime(value: DateValue) {
  const date = toValidDate(value);
  return date ? format(date, "d MMM yyyy, h:mm a") : "–";
}

/**
 * Lower-case text a table search looks in, so a date is found as shown or as
 * typed: 29 Dec 2026, 29 December 2026, 29/12/2026, 5/1/2026 or 2026-12-29.
 */
export function dateSearchText(value: DateValue) {
  const date = toValidDate(value);
  if (!date) return "";
  return [
    "d MMM yyyy",
    "d MMMM yyyy",
    "dd/MM/yyyy",
    "d/M/yyyy",
    "dd-MM-yyyy",
    "yyyy-MM-dd",
  ]
    .map((pattern) => format(date, pattern))
    .join(" | ")
    .toLowerCase();
}
