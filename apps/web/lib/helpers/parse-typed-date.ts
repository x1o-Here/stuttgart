const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** "dec", "sept" or "December" → 1–12; undefined when it isn't a month. */
function monthNumber(word: string): number | undefined {
  if (word.length < 3) return undefined;
  const index = MONTHS.findIndex((month) => month.startsWith(word));
  return index === -1 ? undefined : index + 1;
}

/** Two-digit years are this century: 26 → 2026. */
function fullYear(text: string) {
  const year = Number(text);
  return text.length === 2 ? 2000 + year : year;
}

function buildDate(year: number, month: number, day: number) {
  if (year < 1900 || year > 2100) return undefined;
  const date = new Date(year, month - 1, day);
  // 31/02 would roll over into March, so check it is still the same day.
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : undefined;
}

/**
 * Reads a date typed by hand, in local time. Numbers are day first:
 *
 *   29/12/2026 · 29-12-26 · 29.12.2026 · 29 Dec 2026 · December 29, 2026 · 2026-12-29
 *
 * Returns undefined when it can't be read, rather than guessing.
 */
export function parseTypedDate(text: string): Date | undefined {
  const input = text.trim().toLowerCase();

  const iso = input.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (iso) return buildDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const numeric = input.match(
    /^(\d{1,2})[-/.\s]+(\d{1,2})[-/.\s]+(\d{4}|\d{2})$/,
  );
  if (numeric) {
    return buildDate(
      fullYear(numeric[3]),
      Number(numeric[2]),
      Number(numeric[1]),
    );
  }

  const dayFirst = input.match(
    /^(\d{1,2})(?:st|nd|rd|th)?[-/.,\s]*([a-z]+)[-/.,\s]*(\d{4}|\d{2})$/,
  );
  const monthFirst = input.match(
    /^([a-z]+)[-/.,\s]*(\d{1,2})(?:st|nd|rd|th)?[-/.,\s]+(\d{4}|\d{2})$/,
  );
  const [day, word, year] = dayFirst
    ? [dayFirst[1], dayFirst[2], dayFirst[3]]
    : monthFirst
      ? [monthFirst[2], monthFirst[1], monthFirst[3]]
      : [];
  if (!day || !word || !year) return undefined;
  const month = monthNumber(word);
  return month ? buildDate(fullYear(year), month, Number(day)) : undefined;
}
