-- Running charts: a vehicle's trip log, fuel and the driver's cash.
-- Advances and the settlement each own a ledger entry (tag "running-chart");
-- expenses are recorded only, so their cost stays on the vehicle account.

-- CreateTable
CREATE TABLE "running_charts" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "serial_no" INTEGER NOT NULL,
    "start_date" TIMESTAMPTZ(3) NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "driver_id" TEXT NOT NULL,
    "assistant_id" TEXT,
    "from_account_id" TEXT NOT NULL,
    "to_account_id" TEXT NOT NULL,
    "fuel_loss_litres" DECIMAL(10,2),
    "fuel_loss_amount" DECIMAL(14,2),
    "settlement_transaction_id" TEXT,
    "entity_status" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by_id" TEXT,
    "updated_by_id" TEXT,

    CONSTRAINT "running_charts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "running_chart_trips" (
    "id" TEXT NOT NULL,
    "chart_id" TEXT NOT NULL,
    "trip_no" INTEGER NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "company" TEXT NOT NULL,
    "start" TEXT NOT NULL,
    "end" TEXT NOT NULL,
    "weight_tons" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "bill_no" TEXT NOT NULL DEFAULT '',
    "crn_no" TEXT NOT NULL DEFAULT '',
    "start_meter" INTEGER NOT NULL,
    "end_meter" INTEGER NOT NULL,

    CONSTRAINT "running_chart_trips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "running_chart_fuel" (
    "id" TEXT NOT NULL,
    "chart_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "litres" DECIMAL(10,2) NOT NULL,
    "rupees" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "meter_reading" INTEGER NOT NULL,

    CONSTRAINT "running_chart_fuel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "running_chart_advances" (
    "id" TEXT NOT NULL,
    "chart_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "voucher_no" TEXT NOT NULL DEFAULT '',
    "amount" DECIMAL(14,2) NOT NULL,
    "transaction_id" TEXT,

    CONSTRAINT "running_chart_advances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "running_chart_expenses" (
    "id" TEXT NOT NULL,
    "chart_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "is_bata" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "running_chart_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "running_charts_settlement_transaction_id_key" ON "running_charts"("settlement_transaction_id");

-- CreateIndex
CREATE INDEX "running_charts_vehicle_id_start_date_idx" ON "running_charts"("vehicle_id", "start_date");

-- CreateIndex
CREATE UNIQUE INDEX "running_charts_company_id_serial_no_key" ON "running_charts"("company_id", "serial_no") WHERE (entity_status);

-- CreateIndex
CREATE UNIQUE INDEX "running_chart_trips_chart_id_trip_no_key" ON "running_chart_trips"("chart_id", "trip_no");

-- CreateIndex
CREATE INDEX "running_chart_fuel_chart_id_position_idx" ON "running_chart_fuel"("chart_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "running_chart_advances_transaction_id_key" ON "running_chart_advances"("transaction_id");

-- CreateIndex
CREATE INDEX "running_chart_advances_chart_id_position_idx" ON "running_chart_advances"("chart_id", "position");

-- CreateIndex
CREATE INDEX "running_chart_expenses_chart_id_position_idx" ON "running_chart_expenses"("chart_id", "position");

-- AddForeignKey
ALTER TABLE "running_charts" ADD CONSTRAINT "running_charts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_charts" ADD CONSTRAINT "running_charts_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_charts" ADD CONSTRAINT "running_charts_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_charts" ADD CONSTRAINT "running_charts_assistant_id_fkey" FOREIGN KEY ("assistant_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_charts" ADD CONSTRAINT "running_charts_from_account_id_fkey" FOREIGN KEY ("from_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_charts" ADD CONSTRAINT "running_charts_to_account_id_fkey" FOREIGN KEY ("to_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_charts" ADD CONSTRAINT "running_charts_settlement_transaction_id_fkey" FOREIGN KEY ("settlement_transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_charts" ADD CONSTRAINT "running_charts_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_charts" ADD CONSTRAINT "running_charts_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_chart_trips" ADD CONSTRAINT "running_chart_trips_chart_id_fkey" FOREIGN KEY ("chart_id") REFERENCES "running_charts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_chart_fuel" ADD CONSTRAINT "running_chart_fuel_chart_id_fkey" FOREIGN KEY ("chart_id") REFERENCES "running_charts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_chart_advances" ADD CONSTRAINT "running_chart_advances_chart_id_fkey" FOREIGN KEY ("chart_id") REFERENCES "running_charts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_chart_advances" ADD CONSTRAINT "running_chart_advances_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_chart_expenses" ADD CONSTRAINT "running_chart_expenses_chart_id_fkey" FOREIGN KEY ("chart_id") REFERENCES "running_charts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

