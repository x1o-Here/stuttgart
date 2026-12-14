-- An invoice can bill any number of cash memos (none, one or many); a memo
-- is still on at most one invoice. The link moves from invoices.cash_memo_id
-- to cash_memos.invoice_id.

-- AlterTable
ALTER TABLE "cash_memos" ADD COLUMN "invoice_id" TEXT;

-- Carry over existing links.
UPDATE "cash_memos" AS m
SET "invoice_id" = i."id"
FROM "invoices" AS i
WHERE i."cash_memo_id" = m."id";

-- DropForeignKey / DropIndex / AlterTable
ALTER TABLE "invoices" DROP CONSTRAINT "invoices_cash_memo_id_fkey";
DROP INDEX "invoices_cash_memo_id_key";
ALTER TABLE "invoices" DROP COLUMN "cash_memo_id";

-- CreateIndex
CREATE INDEX "cash_memos_invoice_id_idx" ON "cash_memos"("invoice_id");

-- AddForeignKey
ALTER TABLE "cash_memos" ADD CONSTRAINT "cash_memos_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;
