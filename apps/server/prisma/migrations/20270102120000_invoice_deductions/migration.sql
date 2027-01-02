-- Rows of an invoice's Deductions table, subtracted from its value of supply.
ALTER TABLE "invoice_line_items" ADD COLUMN     "is_deduction" BOOLEAN NOT NULL DEFAULT false;
