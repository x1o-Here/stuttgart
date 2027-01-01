/** Invoice paper: US Letter, portrait (8.5in × 11in). */
export const INVOICE_PAPER = {
  widthIn: 8.5,
  heightIn: 11,
  /** Top and bottom margin of every printed page. */
  marginYIn: 0.5,
  marginXIn: 0.6,
  /** Extra space above the title on the first exported page. */
  firstPageTopGapIn: 1,
} as const;
