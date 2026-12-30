import { EmployeeDialog } from "./employee-dialog";

/** Under a driver picker with nobody to pick. */
export function NoDrivers() {
  return (
    <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      No drivers yet. Add an employee with the Driver role.
      <EmployeeDialog forDriver />
    </p>
  );
}
