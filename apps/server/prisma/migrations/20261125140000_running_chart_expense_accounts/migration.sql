-- Each spent-by-driver row is posted on its own: from its from account
-- (default the chart's vehicle account) to its to account (default the
-- system "Vehicle Expenses" account). No running charts existed before this.
ALTER TABLE "running_chart_expenses" ADD COLUMN     "from_account_id" TEXT NOT NULL,
ADD COLUMN     "to_account_id" TEXT NOT NULL,
ADD COLUMN     "transaction_id" TEXT;

CREATE UNIQUE INDEX "running_chart_expenses_transaction_id_key" ON "running_chart_expenses"("transaction_id");

ALTER TABLE "running_chart_expenses" ADD CONSTRAINT "running_chart_expenses_from_account_id_fkey" FOREIGN KEY ("from_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "running_chart_expenses" ADD CONSTRAINT "running_chart_expenses_to_account_id_fkey" FOREIGN KEY ("to_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "running_chart_expenses" ADD CONSTRAINT "running_chart_expenses_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
