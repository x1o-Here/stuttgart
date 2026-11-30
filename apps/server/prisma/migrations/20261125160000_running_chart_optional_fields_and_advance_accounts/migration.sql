-- Trip weight, fuel rupees and fuel meter reading become optional.
-- Each advance records the account the cash came from (default Petty Cash
-- (Main)); it always goes to the chart's vehicle account.

-- AlterTable
ALTER TABLE "running_chart_trips" ALTER COLUMN "weight_tons" DROP NOT NULL,
ALTER COLUMN "weight_tons" DROP DEFAULT;

-- AlterTable
ALTER TABLE "running_chart_fuel" ALTER COLUMN "rupees" DROP NOT NULL,
ALTER COLUMN "rupees" DROP DEFAULT,
ALTER COLUMN "meter_reading" DROP NOT NULL;

-- AlterTable
ALTER TABLE "running_chart_advances" ADD COLUMN     "from_account_id" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "running_chart_advances" ADD CONSTRAINT "running_chart_advances_from_account_id_fkey" FOREIGN KEY ("from_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

