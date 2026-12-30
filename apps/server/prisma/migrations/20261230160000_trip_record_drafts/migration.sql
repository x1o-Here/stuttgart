-- Unfinished running charts and trip series, saved as typed.
CREATE TABLE "trip_record_drafts" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by_id" TEXT,
    "updated_by_id" TEXT,

    CONSTRAINT "trip_record_drafts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "trip_record_drafts_kind" CHECK ("kind" IN ('chart', 'series'))
);
CREATE INDEX "trip_record_drafts_company_id_updated_at_idx" ON "trip_record_drafts"("company_id", "updated_at");
ALTER TABLE "trip_record_drafts" ADD CONSTRAINT "trip_record_drafts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "trip_record_drafts" ADD CONSTRAINT "trip_record_drafts_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "trip_record_drafts" ADD CONSTRAINT "trip_record_drafts_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
