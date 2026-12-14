-- Each fuel row says which account paid for it; one with rupees posts a
-- ledger entry from that account to the Fuel account.

ALTER TABLE "running_chart_fuel" ADD COLUMN "from_account_id" TEXT;
ALTER TABLE "running_chart_fuel" ADD COLUMN "transaction_id" TEXT;

-- Existing rows take their chart's default (Petty Cash (Main)). They stay
-- unposted until the chart is next saved.
UPDATE "running_chart_fuel" AS f
SET "from_account_id" = c."from_account_id"
FROM "running_charts" AS c
WHERE f."chart_id" = c."id";

ALTER TABLE "running_chart_fuel" ALTER COLUMN "from_account_id" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "running_chart_fuel_transaction_id_key" ON "running_chart_fuel"("transaction_id");

-- AddForeignKey
ALTER TABLE "running_chart_fuel" ADD CONSTRAINT "running_chart_fuel_from_account_id_fkey" FOREIGN KEY ("from_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "running_chart_fuel" ADD CONSTRAINT "running_chart_fuel_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
