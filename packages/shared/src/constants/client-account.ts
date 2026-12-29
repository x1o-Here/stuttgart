/** System account type used for per-client ledger accounts. */
export const CLIENT_ACCOUNT_TYPE_NAME = "Client";
export const CLIENT_ACCOUNT_TYPE_SHORT_FORM = "CL";

export function isClientAccountTypeName(
  name: string | undefined | null,
): boolean {
  return (
    (name ?? "").trim().toLowerCase() === CLIENT_ACCOUNT_TYPE_NAME.toLowerCase()
  );
}

export const SUPPLIER_ACCOUNT_TYPE_NAME = "Supplier";
export const SUPPLIER_ACCOUNT_TYPE_SHORT_FORM = "SP";

export function isSupplierAccountTypeName(
  name: string | undefined | null,
): boolean {
  return (
    (name ?? "").trim().toLowerCase() ===
    SUPPLIER_ACCOUNT_TYPE_NAME.toLowerCase()
  );
}

/** System account type for per-vehicle ledger accounts. */
export const VEHICLE_ACCOUNT_TYPE_NAME = "Vehicle";
export const VEHICLE_ACCOUNT_TYPE_SHORT_FORM = "VH";

export function isVehicleAccountTypeName(
  name: string | undefined | null,
): boolean {
  return isNamed(name, VEHICLE_ACCOUNT_TYPE_NAME);
}

/** A vehicle's account is named after its number: "Vehicle (WP-1234)". */
export function vehicleAccountName(vehicleNumber: string): string {
  return `${VEHICLE_ACCOUNT_TYPE_NAME} (${vehicleNumber.trim()})`;
}

/** System account type for per-employee ledger accounts and the company's EPF / ETF accounts. */
export const EMPLOYEE_ACCOUNT_TYPE_NAME = "Employee";
export const EMPLOYEE_ACCOUNT_TYPE_SHORT_FORM = "EM";

export function isEmployeeAccountTypeName(
  name: string | undefined | null,
): boolean {
  return isNamed(name, EMPLOYEE_ACCOUNT_TYPE_NAME);
}

/** An employee's account is named after them: "EMP_<name>". */
export function employeeAccountName(employeeName: string): string {
  return `EMP_${employeeName.trim()}`;
}

/** One EPF and one ETF account per company, shared by all employees. */
export const EPF_ACCOUNT_NAME = "EPF";
export const ETF_ACCOUNT_NAME = "ETF";

/** System account on the other side of every client invoice entry. */
export const SALES_ACCOUNT_TYPE_NAME = "Sales";
export const SALES_ACCOUNT_TYPE_SHORT_FORM = "SL";

/** System account on the other side of every supplier invoice entry. */
export const PURCHASES_ACCOUNT_TYPE_NAME = "Purchases";
export const PURCHASES_ACCOUNT_TYPE_SHORT_FORM = "PU";

function isNamed(name: string | undefined | null, wanted: string): boolean {
  return (name ?? "").trim().toLowerCase() === wanted.toLowerCase();
}

/** Account types hidden from the Accounts dashboard unless explicitly filtered. */
export function isHiddenByDefaultAccountType(
  name: string | undefined | null,
): boolean {
  return (
    isClientAccountTypeName(name) ||
    isSupplierAccountTypeName(name) ||
    isVehicleAccountTypeName(name)
  );
}

/** Client, Supplier, Vehicle, Employee, Sales, Purchases, Petty Cash and Vehicle Expenses account types are created and managed by the system. */
export function isSystemAccountTypeName(
  name: string | undefined | null,
): boolean {
  return (
    isClientAccountTypeName(name) ||
    isSupplierAccountTypeName(name) ||
    isVehicleAccountTypeName(name) ||
    isEmployeeAccountTypeName(name) ||
    isNamed(name, SALES_ACCOUNT_TYPE_NAME) ||
    isNamed(name, PURCHASES_ACCOUNT_TYPE_NAME) ||
    isNamed(name, PETTY_CASH_ACCOUNT_TYPE_NAME) ||
    isNamed(name, VEHICLE_EXPENSES_ACCOUNT_TYPE_NAME)
  );
}

export function isProtectedAccountType(item: {
  name?: string | null;
  isSystem?: boolean;
}): boolean {
  return item.isSystem === true || isSystemAccountTypeName(item.name);
}

/** System account type for the company's petty cash account. */
export const PETTY_CASH_ACCOUNT_TYPE_NAME = "Petty Cash";
export const PETTY_CASH_ACCOUNT_TYPE_SHORT_FORM = "PC";

/** The company's main petty cash account; running-chart advances come from it and leftovers go back to it. */
export const PETTY_CASH_ACCOUNT_NAME = "Petty Cash (Main)";

/** Tag on running-chart ledger entries; these entries are changed only through their running chart. */
export const RUNNING_CHART_TAG = "running-chart";

/** System account type and account that running-chart expenses go to by default. */
export const VEHICLE_EXPENSES_ACCOUNT_TYPE_NAME = "Vehicle Expenses";
export const VEHICLE_EXPENSES_ACCOUNT_TYPE_SHORT_FORM = "VE";
export const VEHICLE_EXPENSES_ACCOUNT_NAME = "Vehicle Expenses";

/** Account that running-chart fuel is paid into (under the Vehicle Expenses type). */
export const FUEL_ACCOUNT_NAME = "Fuel";

/** The system employee role; employees with it can drive or assist on running charts. */
export const DRIVER_ROLE_NAME = "Driver";

export function isDriverRole(role: string | undefined | null): boolean {
  return isNamed(role, DRIVER_ROLE_NAME);
}

/** Description of the expense row every running chart starts with. */
export const BATA_EXPENSE_DESCRIPTION = "Bata";

/** Company-wide accounts the app finds by name, whatever their type. */
const MANAGED_ACCOUNT_NAMES = [
  PETTY_CASH_ACCOUNT_NAME,
  VEHICLE_EXPENSES_ACCOUNT_NAME,
  FUEL_ACCOUNT_NAME,
  EPF_ACCOUNT_NAME,
  ETF_ACCOUNT_NAME,
];

/**
 * Accounts the app names and posts to itself: those of a client, supplier,
 * vehicle or employee, and the company-wide ones it finds by name or type.
 * Renaming one by hand would make the app create a second one.
 */
export function isManagedAccount(account: {
  name: string;
  accountType?: string | null;
  clientId?: string | null;
  supplierId?: string | null;
  vehicleId?: string | null;
  employeeId?: string | null;
}): boolean {
  return (
    Boolean(
      account.clientId ||
        account.supplierId ||
        account.vehicleId ||
        account.employeeId,
    ) ||
    isNamed(account.accountType, SALES_ACCOUNT_TYPE_NAME) ||
    isNamed(account.accountType, PURCHASES_ACCOUNT_TYPE_NAME) ||
    MANAGED_ACCOUNT_NAMES.some((name) => isNamed(account.name, name))
  );
}
