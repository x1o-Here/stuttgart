-- Cash memos group running-chart trips under a bill for one customer and
-- vehicle. A trip is on at most one memo (running_chart_trips.cash_memo_id).

-- AlterTable
ALTER TABLE "running_chart_trips" ADD COLUMN     "cash_memo_id" TEXT;

-- CreateTable
CREATE TABLE "cash_memos" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "bill_no" INTEGER NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "entity_status" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by_id" TEXT,
    "updated_by_id" TEXT,

    CONSTRAINT "cash_memos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cash_memos_company_id_date_idx" ON "cash_memos"("company_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "cash_memos_company_id_bill_no_key" ON "cash_memos"("company_id", "bill_no") WHERE (entity_status);

-- CreateIndex
CREATE INDEX "running_chart_trips_cash_memo_id_idx" ON "running_chart_trips"("cash_memo_id");

-- AddForeignKey
ALTER TABLE "running_chart_trips" ADD CONSTRAINT "running_chart_trips_cash_memo_id_fkey" FOREIGN KEY ("cash_memo_id") REFERENCES "cash_memos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_memos" ADD CONSTRAINT "cash_memos_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_memos" ADD CONSTRAINT "cash_memos_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_memos" ADD CONSTRAINT "cash_memos_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_memos" ADD CONSTRAINT "cash_memos_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_memos" ADD CONSTRAINT "cash_memos_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

