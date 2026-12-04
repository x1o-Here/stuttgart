-- The account a running chart's driver balance is settled against, picked
-- on save instead of always Petty Cash (Main).

-- AlterTable
ALTER TABLE "running_charts" ADD COLUMN     "settlement_account_id" TEXT;

-- Charts settled so far went to their from account (Petty Cash (Main)).
UPDATE "running_charts" SET "settlement_account_id" = "from_account_id" WHERE "settlement_transaction_id" IS NOT NULL;

-- CreateIndex
CREATE INDEX "running_charts_settlement_account_id_idx" ON "running_charts"("settlement_account_id");

-- AddForeignKey
ALTER TABLE "running_charts" ADD CONSTRAINT "running_charts_settlement_account_id_fkey" FOREIGN KEY ("settlement_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
