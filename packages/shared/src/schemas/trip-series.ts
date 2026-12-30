import { z } from "zod";
import type { RunningChartStatus } from "../running-charts/status.js";
import { dateField, meter, optional, type TripDto, tripBaseSchema } from "./running-charts.js";

/** A trip on its own: it names its vehicle and client. The driver and meters are optional. */
export const tripSeriesTripSchema = tripBaseSchema
  .extend({
    vehicleId: z.string().min(1, "Vehicle is required"),
    driverId: z.string().nullish().transform((v) => v || null),
    clientId: z.string({ error: "Company is required" }).min(1, "Company is required"),
    startMeter: optional(meter),
    endMeter: optional(meter),
  })
  .refine((t) => (t.startMeter === null) === (t.endMeter === null), {
    message: "Enter both meters or neither",
    path: ["endMeter"],
  })
  .refine((t) => t.startMeter === null || t.endMeter === null || t.endMeter >= t.startMeter, {
    message: "End meter can't be less than start meter",
    path: ["endMeter"],
  });

/** Trip-series form, and the body of POST/PATCH /companies/:c/trip-series. */
export const tripSeriesInputSchema = z.object({
  serialNo: z.coerce
    .number()
    .int("Number must be a whole number")
    .min(1, "Number must be 1 or more")
    .max(9999, "Number is at most 4 digits"),
  date: dateField,
  trips: z.array(tripSeriesTripSchema).min(1, "Add at least one trip"),
});
export type TripSeriesInput = z.input<typeof tripSeriesInputSchema>;
export type TripSeriesParsed = z.output<typeof tripSeriesInputSchema>;

/** Trips recorded without a running chart. Nothing in it goes to the accounts. */
export type TripSeriesDto = {
  id: string;
  serialNo: number;
  date: string;
  status: RunningChartStatus;
  trips: TripDto[];
  createdAt: string;
};

/**
 * A row in a list of trip series. In one vehicle's list, the drivers, trip
 * count and distance are of that vehicle's trips only.
 */
export type TripSeriesSummaryDto = {
  id: string;
  serialNo: number;
  date: string;
  /** Each vehicle and driver once, in trip order. */
  vehicleNames: string[];
  driverNames: string[];
  tripCount: number;
  /** Trips with meters only; null when none has them. */
  totalDistance: number | null;
  status: RunningChartStatus;
};

/** GET /companies/:c/trip-series/form-defaults. */
export type TripSeriesFormDefaultsDto = { nextSerialNo: number };
