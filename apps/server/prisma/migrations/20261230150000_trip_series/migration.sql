-- Trips recorded without a running chart.
CREATE TABLE "trip_series" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "serial_no" INTEGER NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "entity_status" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by_id" TEXT,
    "updated_by_id" TEXT,

    CONSTRAINT "trip_series_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "trip_series_company_id_serial_no_key" ON "trip_series"("company_id", "serial_no") WHERE (entity_status);
ALTER TABLE "trip_series" ADD CONSTRAINT "trip_series_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "trip_series" ADD CONSTRAINT "trip_series_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "trip_series" ADD CONSTRAINT "trip_series_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Trips belong to a running chart or a trip series, and carry their own vehicle.
ALTER TABLE "running_chart_trips"
    ALTER COLUMN "chart_id" DROP NOT NULL,
    ALTER COLUMN "start_meter" DROP NOT NULL,
    ALTER COLUMN "end_meter" DROP NOT NULL,
    ADD COLUMN "series_id" TEXT,
    ADD COLUMN "vehicle_id" TEXT,
    ADD COLUMN "driver_id" TEXT,
    ADD COLUMN "client_id" TEXT;

-- Existing trips take their running chart's vehicle.
UPDATE "running_chart_trips" t SET "vehicle_id" = c."vehicle_id"
FROM "running_charts" c WHERE c."id" = t."chart_id";
ALTER TABLE "running_chart_trips" ALTER COLUMN "vehicle_id" SET NOT NULL;

ALTER TABLE "running_chart_trips" ADD CONSTRAINT "running_chart_trips_one_parent"
    CHECK (("chart_id" IS NULL) <> ("series_id" IS NULL));

CREATE UNIQUE INDEX "running_chart_trips_series_id_trip_no_key" ON "running_chart_trips"("series_id", "trip_no");
CREATE INDEX "running_chart_trips_vehicle_id_idx" ON "running_chart_trips"("vehicle_id");
CREATE INDEX "running_chart_trips_client_id_idx" ON "running_chart_trips"("client_id");
ALTER TABLE "running_chart_trips" ADD CONSTRAINT "running_chart_trips_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "trip_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "running_chart_trips" ADD CONSTRAINT "running_chart_trips_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "running_chart_trips" ADD CONSTRAINT "running_chart_trips_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "running_chart_trips" ADD CONSTRAINT "running_chart_trips_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
