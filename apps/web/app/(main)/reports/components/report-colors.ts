/**
 * Report chart colours, defined per theme in globals.css (--series-1…8).
 * Validated on the light and dark panel surfaces for lightness, chroma and
 * colour-blind separation. Slot 3 is just below 3:1 on white, so every chart
 * that uses it keeps a legend and a table view.
 */
export const SERIES_COLORS = [
  "var(--series-1)", // coral (brand)
  "var(--series-2)", // teal
  "var(--series-3)", // ochre
  "var(--series-4)", // violet
  "var(--series-5)", // moss
  "var(--series-6)", // plum
  "var(--series-7)", // blue
  "var(--series-8)", // copper
] as const;

/** Accounts past the eighth slot are drawn neutral rather than reusing a hue. */
export const OVERFLOW_SERIES_COLOR = "var(--muted-foreground)";

/**
 * One colour per account, keyed by id. The eight largest balances (either
 * sign) get the hues so the lines that matter are the coloured ones. Always
 * pass the full account list, never a filtered one, so an account keeps its
 * colour across every chart and table on the page.
 */
export function accountColors(accounts: { id: string; balance: number }[]) {
  const ranked = [...accounts].sort(
    (a, b) =>
      Math.abs(b.balance) - Math.abs(a.balance) || a.id.localeCompare(b.id),
  );
  return new Map<string, string>(
    ranked.map((account, rank) => [
      account.id,
      SERIES_COLORS[rank] ?? OVERFLOW_SERIES_COLOR,
    ]),
  );
}

/** Credit / debit / net flows: teal in, coral out, neutral net (not red/green). */
export const FLOW_COLORS = {
  credits: "var(--chart-2)",
  debits: "var(--chart-1)",
  net: "var(--chart-4)",
} as const;
