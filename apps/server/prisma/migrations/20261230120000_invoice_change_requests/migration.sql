-- Company settings for invoices. Existing companies keep the DMKT code their
-- numbers have used so far; new companies start without one.
ALTER TABLE "companies" ADD COLUMN "invoice_code" TEXT NOT NULL DEFAULT '',
ADD COLUMN "cheque_payee" TEXT NOT NULL DEFAULT '';
UPDATE "companies" SET "invoice_code" = 'DMKT';

-- Invoices used to print this payee for every company. Keep the exact wording
-- for the company it belongs to; the others print their own name.
UPDATE "companies" SET "cheque_payee" = 'D.M.K TRANSPORT (PVT) LTD'
WHERE regexp_replace(lower("name"), '[^a-z]', '', 'g') LIKE 'dmktransport%';

-- Invoices have no due date, so none is ever overdue.
UPDATE "invoices"
SET "status" = (CASE WHEN "outstanding_amount" < "total_including_vat" THEN 'partial' ELSE 'issued' END)::"InvoiceStatus"
WHERE "status" = 'overdue';

-- CreateEnum
CREATE TYPE "InvoiceChangeStatus" AS ENUM ('pending', 'approved', 'declined');

-- CreateTable
CREATE TABLE "invoice_change_requests" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "InvoiceChangeStatus" NOT NULL DEFAULT 'pending',
    "requested_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMPTZ(3),
    "note" TEXT NOT NULL DEFAULT '',
    "expires_at" TIMESTAMPTZ(3),
    "seen_at" TIMESTAMPTZ(3),

    CONSTRAINT "invoice_change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "invoice_change_requests_company_id_status_idx" ON "invoice_change_requests"("company_id", "status");
CREATE INDEX "invoice_change_requests_requested_by_id_idx" ON "invoice_change_requests"("requested_by_id");
CREATE UNIQUE INDEX "invoice_change_requests_invoice_id_requested_by_id_key" ON "invoice_change_requests"("invoice_id", "requested_by_id") WHERE (status = 'pending');

-- AddForeignKey
ALTER TABLE "invoice_change_requests" ADD CONSTRAINT "invoice_change_requests_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoice_change_requests" ADD CONSTRAINT "invoice_change_requests_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invoice_change_requests" ADD CONSTRAINT "invoice_change_requests_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoice_change_requests" ADD CONSTRAINT "invoice_change_requests_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
