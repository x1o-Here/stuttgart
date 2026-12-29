/** Sri Lankan VAT rate applied to tax invoices. */
export const VAT_RATE = 0.18;

export function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

/** Remaining balance = total including VAT − sum of payments. */
export function outstandingFromPayments(
  totalIncludingVat: number,
  paidAmount: number,
): number {
  return roundMoney(
    Math.max(0, roundMoney(totalIncludingVat) - roundMoney(paidAmount)),
  );
}

export type VatSplit = { billAmount: number; vatAmount: number; total: number };

/**
 * Splits a VAT-inclusive total into bill amount + VAT. VAT is derived as
 * total − bill so the two parts always add back to the total exactly.
 * Companies not registered for VAT claim none: the whole total is the bill.
 */
export function splitVatInclusive(
  totalIncludingVat: number,
  vatRegistered = true,
): VatSplit {
  const total = roundMoney(Math.max(0, totalIncludingVat));
  if (!vatRegistered) return { billAmount: total, vatAmount: 0, total };
  const billAmount = roundMoney(total / (1 + VAT_RATE));
  return { billAmount, vatAmount: roundMoney(total - billAmount), total };
}

/**
 * A supplier's tax invoice number is recorded as printed. Most have 15
 * characters, so any other length gets a warning but can still be saved.
 */
export const TAX_INVOICE_NO_LENGTH = 15;
export const TAX_INVOICE_NO_MAX_LENGTH = 50;

/** Capital letters and single spaces, so the same number is never saved twice. */
export function normalizeTaxInvoiceNo(value: string) {
  return value.trim().replace(/\s+/g, " ").toUpperCase();
}

/** Returns an error message, or null when the number is valid. */
export function validateTaxInvoiceNo(value: string): string | null {
  const normalized = normalizeTaxInvoiceNo(value);
  if (!normalized) return "Tax invoice no is required.";
  if (normalized.length > TAX_INVOICE_NO_MAX_LENGTH) {
    return `Use ${TAX_INVOICE_NO_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

/** Something to check before saving, or null. Never stops the save. */
export function taxInvoiceNoWarning(value: string): string | null {
  const { length } = normalizeTaxInvoiceNo(value);
  if (!length || length === TAX_INVOICE_NO_LENGTH) return null;
  return `Tax invoice numbers usually have ${TAX_INVOICE_NO_LENGTH} characters; this has ${length}. If it matches the paper, you can save it.`;
}
