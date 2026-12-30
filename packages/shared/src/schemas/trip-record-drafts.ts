import { z } from "zod";
import type { TripRecordKind } from "../running-charts/status.js";

/**
 * A trip record someone hasn't finished: the form as typed, checked only for
 * shape and size. It has no number of its own, posts nothing to the accounts
 * and can't go on a cash memo. Missing fields read as empty.
 */
const typed = z.string().max(500, "Too long").default("");
const day = z.union([z.iso.date(), z.literal("")]).default("");
const rows = <T extends z.ZodType>(row: T) => z.array(row).max(500, "Too many rows").default([]);
const dated = { date: day, dateTouched: z.boolean().default(true) };

const draftTripSchema = z.object({
  ...dated,
  vehicleId: typed,
  vehicleName: typed,
  driverId: typed,
  driverName: typed,
  clientId: typed,
  company: typed,
  start: typed,
  end: typed,
  weightTons: typed,
  billNo: typed,
  crnNo: typed,
  startMeter: typed,
  endMeter: typed,
});

export const chartDraftSchema = z.object({
  /** "" while the serial is still the suggested one. */
  serialNo: typed,
  startDate: day,
  vehicleId: typed,
  driverId: typed,
  assistantId: typed,
  trips: rows(draftTripSchema),
  fuel: rows(z.object({ ...dated, litres: typed, rupees: typed, meterReading: typed, fromAccountId: typed })),
  fuelLossLitres: typed,
  fuelLossAmount: typed,
  advances: rows(z.object({ ...dated, voucherNo: typed, amount: typed, fromAccountId: typed })),
  expenses: rows(
    z.object({ ...dated, description: typed, amount: typed, isBata: z.boolean().default(false), toAccountId: typed }),
  ),
  settlementAccountId: typed,
  /** The step it was saved on, and the furthest one opened. */
  step: z.number().int().min(0).max(20).default(0),
  reached: z.number().int().min(0).max(20).default(0),
});

export const seriesDraftSchema = z.object({
  serialNo: typed,
  date: day,
  trips: rows(draftTripSchema),
});

export type ChartDraft = z.output<typeof chartDraftSchema>;
export type SeriesDraft = z.output<typeof seriesDraftSchema>;

/** Body of POST /companies/:c/trip-record-drafts. */
export const tripRecordDraftInputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("chart"), data: chartDraftSchema }),
  z.object({ kind: z.literal("series"), data: seriesDraftSchema }),
]);
export type TripRecordDraftInput = z.output<typeof tripRecordDraftInputSchema>;

/** Body of PATCH: `version` is the one that was opened, so nobody's changes are overwritten unseen. */
export const tripRecordDraftUpdateSchema = z.intersection(
  tripRecordDraftInputSchema,
  z.object({ version: z.number().int() }),
);
export type TripRecordDraftUpdate = z.output<typeof tripRecordDraftUpdateSchema>;

export type TripRecordDraftDto = TripRecordDraftInput & { id: string; version: number };

export type TripRecordDraftSummaryDto = {
  kind: TripRecordKind;
  id: string;
  /** null while the serial is still the suggested one. */
  serialNo: number | null;
  date: string;
  vehicleIds: string[];
  vehicleNames: string[];
  driverNames: string[];
  tripCount: number;
  updatedAt: string;
  updatedByName: string | null;
};
