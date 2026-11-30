-- Employee roles become a lookup list. Every company gets the system
-- "Driver" role, and the roles employees already have are added to the list.
CREATE TABLE "employee_roles" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "short_form" TEXT NOT NULL DEFAULT '',
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "entity_status" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_roles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "employee_roles_company_id_name_key" ON "employee_roles"("company_id", "name");

ALTER TABLE "employee_roles" ADD CONSTRAINT "employee_roles_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Existing "driver" spellings become "Driver".
UPDATE "employees" SET "role" = 'Driver' WHERE lower(trim("role")) = 'driver';

INSERT INTO "employee_roles" ("id", "company_id", "name", "is_system")
SELECT 'role_' || md5("id" || ':Driver'), "id", 'Driver', true FROM "companies";

INSERT INTO "employee_roles" ("id", "company_id", "name")
SELECT DISTINCT ON ("company_id", trim("role")) 'role_' || md5("company_id" || ':' || trim("role")), "company_id", trim("role")
FROM "employees"
WHERE trim("role") <> '' AND trim("role") <> 'Driver'
ON CONFLICT ("company_id", "name") DO NOTHING;
