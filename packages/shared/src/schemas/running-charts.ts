import { z } from "zod";
import type { RunningChartStatus, TripRecordKind, TripStatus } from "../running-charts/status.js";
import { computeChartTotals } from "../running-charts/totals.js";

/** Dates travel as ISO strings or "YYYY-MM-DD"; both become Date. */
export const dateField = z.coerce.date({ error: "Enter a valid date" });
const number = z.coerce.number().refine(Number.isFinite, "Enter a number");
const nonNegative = number.refine((n) => n >= 0, "Can't be negative");
const positive = number.refine((n) => n > 0, "Must be greater than zero");
export const meter = z.coerce.number().int("Whole kilometres only").min(0, "Can't be negative");
const text = (max = 120) => z.string().trim().max(max, "Too long").default("");
/** Optional number: blank (null, undefined or "") is stored as null. */
export const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" || v === undefined ? null : v), schema.nullable());

/** What a trip holds in every kind of trip record; meters and people differ by kind. */
export const tripBaseSchema = z.object({
  /** Set for a trip already saved on this record, so it keeps its ID (and cash memo). */
  id: z.string().nullish().transform((v) => v || null),
  date: dateField,
  /** The client the trip was for. The server fills `company` with its name. */
  clientId: z.string().nullish().transform((v) => v || null),
  /** Kept as typed on trips saved before companies were picked from clients. */
  company: text(120),
  start: z.string().trim().min(1, "Start is required").max(120, "Too long"),
  end: z.string().trim().min(1, "End is required").max(120, "Too long"),
  weightTons: optional(nonNegative),
  billNo: text(60),
  crnNo: text(60),
});

export const runningChartTripSchema = tripBaseSchema
  .extend({ startMeter: meter, endMeter: meter })
  .refine((t) => t.endMeter >= t.startMeter, {
    message: "End meter can't be less than start meter",
    path: ["endMeter"],
  });

export const runningChartFuelSchema = z.object({
  date: dateField,
  litres: positive,
  rupees: optional(nonNegative),
  meterReading: optional(meter),
  /** Who paid; default Petty Cash (Main). The rupees always go to the Fuel account. */
  fromAccountId: z.string().nullish().transform((v) => v || null),
});

export const runningChartAdvanceSchema = z.object({
  date: dateField,
  voucherNo: text(40),
  amount: positive,
  /** Where the cash came from; default Petty Cash (Main). It always goes to the vehicle's account. */
  fromAccountId: z.string().nullish().transform((v) => v || null),
});

export const runningChartExpenseSchema = z.object({
  date: dateField,
  description: z.string().trim().min(1, "Description is required").max(200, "Too long"),
  amount: nonNegative,
  isBata: z.boolean().default(false),
  /** Where the spending is charged; default Vehicle Expenses. It always comes from the vehicle's account. */
  toAccountId: z.string().nullish().transform((v) => v || null),
});

/** Running-chart form, and the body of POST/PATCH /companies/:c/running-charts. */
export const runningChartInputSchema = z
  .object({
    serialNo: z.coerce
      .number()
      .int("Serial must be a whole number")
      .min(1, "Serial must be 1 or more")
      .max(9999, "Serial is at most 4 digits"),
    startDate: dateField,
    vehicleId: z.string().min(1, "Vehicle is required"),
    driverId: z.string().min(1, "Driver is required"),
    assistantId: z.string().nullish().transform((v) => v || null),
    trips: z.array(runningChartTripSchema).min(1, "Add at least one trip"),
    fuel: z.array(runningChartFuelSchema).default([]),
    fuelLossLitres: nonNegative.nullish().transform((v) => v ?? null),
    fuelLossAmount: nonNegative.nullish().transform((v) => v ?? null),
    advances: z.array(runningChartAdvanceSchema).default([]),
    expenses: z.array(runningChartExpenseSchema).default([]),
    /**
     * Where the driver's balance is settled: credited with a leftover, debited
     * for a shortfall. Required when the balance isn't zero; there's no default.
     */
    settlementAccountId: z.string().nullish().transform((v) => v || null),
  })
  .refine((c) => !c.assistantId || c.assistantId !== c.driverId, {
    message: "The assistant can't be the driver",
    path: ["assistantId"],
  })
  .refine((c) => c.settlementAccountId !== null || computeChartTotals(c).balance === 0, {
    message: "Pick the account to settle the driver's balance with",
    path: ["settlementAccountId"],
  });
export type RunningChartInput = z.input<typeof runningChartInputSchema>;
export type RunningChartParsed = z.output<typeof runningChartInputSchema>;

/** A trip of any trip record. Meters are always set on a running chart's trips. */
export type TripDto = {
  id: string;
  tripNo: number;
  date: string;
  vehicleId: string;
  vehicleName: string;
  driverId: string | null;
  driverName: string | null;
  clientId: string | null;
  /** The client's current name, or what was typed when there's no client. */
  company: string;
  start: string;
  end: string;
  weightTons: number | null;
  billNo: string;
  crnNo: string;
  startMeter: number | null;
  endMeter: number | null;
  status: TripStatus;
  cashMemoId: string | null;
  cashMemoBillNo: number | null;
};

export type RunningChartFuelDto = {
  date: string;
  litres: number;
  rupees: number | null;
  meterReading: number | null;
  fromAccountId: string;
  fromAccountName: string;
};
export type RunningChartAdvanceDto = {
  date: string;
  voucherNo: string;
  amount: number;
  fromAccountId: string;
  fromAccountName: string;
};
export type RunningChartExpenseDto = {
  date: string;
  description: string;
  amount: number;
  isBata: boolean;
  toAccountId: string;
  toAccountName: string;
};

/** A running chart as the API returns it. */
export type RunningChartDto = {
  id: string;
  serialNo: number;
  startDate: string;
  vehicleId: string;
  vehicleName: string;
  driverId: string;
  driverName: string;
  assistantId: string | null;
  assistantName: string | null;
  /** Petty Cash (Main): where advances come from by default. */
  pettyCashAccountId: string;
  pettyCashAccountName: string;
  /** The vehicle's account: advances go in, expenses come out. */
  vehicleAccountId: string;
  vehicleAccountName: string;
  /** Where the driver's balance was settled; null when it netted to zero. */
  settlementAccountId: string | null;
  settlementAccountName: string | null;
  status: RunningChartStatus;
  fuelLossLitres: number | null;
  fuelLossAmount: number | null;
  trips: TripDto[];
  fuel: RunningChartFuelDto[];
  advances: RunningChartAdvanceDto[];
  expenses: RunningChartExpenseDto[];
  createdAt: string;
};

/** A row in a list of running charts. */
export type RunningChartSummaryDto = {
  id: string;
  serialNo: number;
  startDate: string;
  vehicleId: string;
  vehicleName: string;
  driverName: string;
  tripCount: number;
  totalDistance: number;
  totalExpenses: number;
  status: RunningChartStatus;
};

/** GET /companies/:c/trips/assignable: trip records with trips a cash memo can take. */
export type AssignableTripRecordDto = {
  kind: TripRecordKind;
  id: string;
  serialNo: number;
  date: string;
  status: RunningChartStatus;
  /** The vehicle's draft trips, plus (when editing a memo) the trips already on it. */
  trips: TripDto[];
};

/** GET /companies/:c/running-charts/form-defaults: what a new chart starts with. */
export type RunningChartFormDefaultsDto = {
  nextSerialNo: number;
  pettyCashAccountId: string;
  /** The vehicle's own account, when ?vehicleId= was given. */
  vehicleAccountId: string | null;
  /** Where expenses go by default. */
  vehicleExpensesAccountId: string;
  /** Where fuel is paid into. */
  fuelAccountId: string;
  fuelAccountName: string;
};
