-- An invoice can bill one cash memo, and a memo can be on only one invoice.

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "cash_memo_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "invoices_cash_memo_id_key" ON "invoices"("cash_memo_id");

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_cash_memo_id_fkey" FOREIGN KEY ("cash_memo_id") REFERENCES "cash_memos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

