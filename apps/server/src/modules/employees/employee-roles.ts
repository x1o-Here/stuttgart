/**
 * Employee roles are a lookup list (Settings → Employee roles). Employees
 * store the role's name. Every company has the system "Driver" role; only
 * employees with it can be picked as driver or assistant on a running chart.
 */
import { BadRequestException } from "@nestjs/common";
import { DRIVER_ROLE_NAME } from "@stuttgart/shared/constants/client-account";
import type { Tx } from "../audit/audit.js";

/** Creates (or revives and protects) the company's Driver role. */
export async function ensureDriverRole(tx: Tx, companyId: string) {
    await tx.employeeRole.upsert({
        where: { companyId_name: { companyId, name: DRIVER_ROLE_NAME } },
        create: { companyId, name: DRIVER_ROLE_NAME, isSystem: true },
        update: { isSystem: true, entityStatus: true },
    });
}

/** The role's name as listed (matched ignoring case); rejects roles not on the list. */
export async function resolveEmployeeRole(tx: Tx, companyId: string, role: string) {
    await ensureDriverRole(tx, companyId);
    const row = await tx.employeeRole.findFirst({
        where: { companyId, entityStatus: true, name: { equals: role.trim(), mode: "insensitive" } },
        select: { name: true },
    });
    if (!row) throw new BadRequestException(`"${role}" isn't an employee role. Add it in Settings → Employee roles.`);
    return row.name;
}
