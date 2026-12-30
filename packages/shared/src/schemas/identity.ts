import { z } from "zod";

export const roleValues = ["admin", "manager", "general", "technician"] as const;
export type RoleValue = (typeof roleValues)[number];

// ── Me ───────────────────────────────────────────────────────────────────

/** GET /me — the signed-in user's profile. */
export type MeDto = {
  uid: string;
  username: string;
  role: RoleValue;
  /** Active companies the user belongs to. */
  companies: { id: string; name: string }[];
};

/** PATCH /me */
export const meUpdateSchema = z.object({
  username: z.string().trim().min(1, "Username is required").max(80, "Too long"),
});
export type MeUpdate = z.infer<typeof meUpdateSchema>;

// ── Users ────────────────────────────────────────────────────────────────

/** Add user form, and the body of POST /users (the server lower-cases the email). */
export const userCreateSchema = z.object({
  username: z.string().trim().min(1, "Username is required").max(80, "Too long"),
  email: z.string().trim().min(1, "Email is required").email("Invalid email address"),
  companies: z.array(z.string()).min(1, "Companies are required"),
  role: z.enum(roleValues, { error: "Role is required" }),
});
export type UserCreate = z.infer<typeof userCreateSchema>;

/** Edit access dialog, and the body of PATCH /users/:uid/access. */
export const userAccessSchema = userCreateSchema.pick({ role: true, companies: true });
export type UserAccess = z.infer<typeof userAccessSchema>;

export type UserDto = {
  id: string;
  username: string;
  email: string;
  role: RoleValue;
  companies: string[];
  companyNames: string[];
  /** Removed accounts stay listed so their history remains traceable. */
  removed: boolean;
  createdAt: string;
};

// ── Companies ────────────────────────────────────────────────────────────

/** Company form, and the body of POST/PATCH /companies[/:id]. */
export const companyInputSchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(160),
  address: z.string().trim().min(1, "Address is required"),
  telephoneNo: z.string().trim().min(1, "Phone is required"),
  tin: z.string().trim().min(1, "TIN is required"),
});
export type CompanyInput = z.infer<typeof companyInputSchema>;

/** PATCH /companies/:id/settings (Settings → Organization). Only the given fields change. */
export const companySettingsSchema = z.object({
  vatRegistered: z.boolean().optional(),
  invoiceCode: z
    .string()
    .trim()
    .toUpperCase()
    .max(10, "Use 10 characters or fewer")
    .regex(/^[A-Z0-9]*$/, "Use only letters and numbers")
    .optional(),
  chequePayee: z.string().trim().max(160, "Too long").optional(),
});
export type CompanySettingsInput = z.infer<typeof companySettingsSchema>;

export const companyStatusSchema = z.object({ active: z.boolean() });
export type CompanyStatusInput = z.infer<typeof companyStatusSchema>;

export type CompanyDto = {
  id: string;
  name: string;
  address: string;
  telephoneNo: string;
  tin: string;
  vatRegistered: boolean;
  /** Middle part of new invoice numbers (26JUL_DMKT_0124); empty leaves it out. */
  invoiceCode: string;
  /** Name cheques are made out to on invoices; empty uses the company name. */
  chequePayee: string;
  entityStatus: boolean;
};

// ── Audit log ────────────────────────────────────────────────────────────

/** The record an audit entry is about, when it still exists and has a page of its own. */
export type AuditRecordRef = {
  kind:
    | "client"
    | "client-invoice"
    | "supplier"
    | "supplier-invoice"
    | "account"
    | "vehicle"
    | "running-chart"
    | "trip-series"
    | "cash-memo"
    | "report";
  id: string;
  /** The client or supplier an invoice belongs to. */
  parentId?: string;
};

export type AuditLogDto = {
  id: string;
  action: string;
  description: string;
  companyId: string;
  companyName: string;
  userId: string;
  /** "(removed)" is appended for removed accounts. */
  username: string;
  /** Null when there is nothing to open, or the reader isn't in that company. */
  record: AuditRecordRef | null;
  createdAt: string;
};
