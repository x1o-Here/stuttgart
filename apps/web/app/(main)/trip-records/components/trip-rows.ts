/** Trip rows as the running-chart and trip-series forms hold them. */
import type { TripRecordKind } from "@stuttgart/shared/running-charts/status";
import type { TripDto } from "@stuttgart/shared/schemas/running-charts";
import type { Problems } from "@/hooks/use-problems";
import type { ChartDraft } from "@/lib/data/trip-record-drafts";
import {
  toDateInput,
  todayValue,
} from "../../running-charts/components/chart-format";

/** `dateTouched`: false while the row's date still follows the record's date. */
export type Dated = { date: string; dateTouched: boolean };

export type TripRow = Dated & {
  id: string;
  /** The saved trip's ID (kept on save, so cash memos keep pointing at it). */
  tripId: string | null;
  /** Set while the trip is on a cash memo; such a trip can't be removed. */
  cashMemoBillNo: number | null;
  /** Vehicle and driver are only filled in on a trip series. */
  vehicleId: string;
  vehicleName: string;
  driverId: string;
  driverName: string;
  /** "" when no client is picked; `company` may then hold text typed long ago. */
  clientId: string;
  company: string;
  start: string;
  end: string;
  weightTons: string;
  billNo: string;
  crnNo: string;
  startMeter: string;
  endMeter: string;
};

export const uid = () => crypto.randomUUID();
export const str = (v: number | null | undefined) =>
  v === null || v === undefined ? "" : String(v);
/** A typed number; NaN when empty. */
export const num = (v: string) => (v.trim() === "" ? Number.NaN : Number(v));
/** A typed number that may be left out. */
export const optionalNumber = (v: string) =>
  v.trim() === "" ? null : Number(v);

export function newTrip(
  date: string,
  previous?: TripRow,
  vehicle?: { id: string; name: string },
): TripRow {
  return {
    id: uid(),
    tripId: null,
    cashMemoBillNo: null,
    date,
    dateTouched: false,
    vehicleId: previous?.vehicleId ?? vehicle?.id ?? "",
    vehicleName: previous?.vehicleName ?? vehicle?.name ?? "",
    driverId: previous?.driverId ?? "",
    driverName: previous?.driverName ?? "",
    clientId: previous?.clientId ?? "",
    company: previous?.company ?? "",
    // The next trip usually starts where the last one ended.
    start: previous?.end ?? "",
    end: "",
    weightTons: "",
    billNo: "",
    crnNo: "",
    startMeter: previous?.endMeter ?? "",
    endMeter: "",
  };
}

export function savedTrip(t: TripDto): TripRow {
  return {
    id: uid(),
    tripId: t.id,
    cashMemoBillNo: t.cashMemoBillNo,
    date: toDateInput(t.date),
    dateTouched: true,
    vehicleId: t.vehicleId,
    vehicleName: t.vehicleName,
    driverId: t.driverId ?? "",
    driverName: t.driverName ?? "",
    clientId: t.clientId ?? "",
    company: t.company,
    start: t.start,
    end: t.end,
    weightTons: str(t.weightTons),
    billNo: t.billNo,
    crnNo: t.crnNo,
    startMeter: str(t.startMeter),
    endMeter: str(t.endMeter),
  };
}

/** A trip kept in a draft. */
export const draftTrip = (t: ChartDraft["trips"][number]): TripRow => ({
  ...t,
  id: uid(),
  tripId: null,
  cashMemoBillNo: null,
  date: t.date || todayValue(),
});

/** The same trip again: its own numbers are left out, and it starts at the last meter. */
export const duplicateTrip = (t: TripRow): TripRow => ({
  ...t,
  id: uid(),
  tripId: null,
  cashMemoBillNo: null,
  billNo: "",
  crnNo: "",
  startMeter: t.endMeter,
  endMeter: "",
});

/** What's wrong with one trip, keyed `<row id>.<field>`. */
export function tripProblems(t: TripRow, kind: TripRecordKind): Problems {
  const found: Problems = {};
  const mark = (field: string, message: string) => {
    found[`${t.id}.${field}`] = message;
  };
  if (kind === "series") {
    if (!t.vehicleId) mark("vehicle", "Select the vehicle.");
    if (!t.clientId) mark("company", "Select the company.");
  }
  if (!t.start.trim()) mark("start", "Enter the start.");
  if (!t.end.trim()) mark("end", "Enter the end.");
  if (t.weightTons !== "" && !(num(t.weightTons) >= 0)) {
    mark("weightTons", "Enter 0 or more.");
  }
  const hasStart = t.startMeter.trim() !== "";
  const hasEnd = t.endMeter.trim() !== "";
  // A trip series may leave both meters out.
  if (kind === "series" && !hasStart && !hasEnd) return found;
  const isMeter = (v: string) => Number.isInteger(num(v)) && num(v) >= 0;
  const missing =
    kind === "series"
      ? "Enter both meters, or leave both empty."
      : "Enter a whole number.";
  if (!isMeter(t.startMeter)) {
    mark("startMeter", hasStart ? "Enter a whole number." : missing);
  }
  if (!isMeter(t.endMeter)) {
    mark("endMeter", hasEnd ? "Enter a whole number." : missing);
  } else if (num(t.endMeter) < num(t.startMeter)) {
    mark("endMeter", "Less than the start meter.");
  }
  return found;
}

/** What both kinds of record send for a trip. */
export const tripInput = (t: TripRow) => ({
  id: t.tripId,
  date: t.date,
  clientId: t.clientId || null,
  company: t.company,
  start: t.start,
  end: t.end,
  weightTons: optionalNumber(t.weightTons),
  billNo: t.billNo,
  crnNo: t.crnNo,
});

export type SetRows<T> = React.Dispatch<React.SetStateAction<T[]>>;

export function patchRow<T extends { id: string }>(
  set: SetRows<T>,
  id: string,
  patch: Partial<T>,
) {
  set((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
}

export function removeRow<T extends { id: string }>(
  set: SetRows<T>,
  id: string,
) {
  set((rows) => rows.filter((r) => r.id !== id));
}

/** Puts a copy of the row directly below it. */
export function duplicateRow<T extends { id: string }>(
  set: SetRows<T>,
  id: string,
  copy: (row: T) => T,
) {
  set((rows) => rows.flatMap((r) => (r.id === id ? [r, copy(r)] : [r])));
}

/** Rows whose date the user hasn't set follow the record's date. */
export const followDate =
  (date: string) =>
  <T extends Dated>(rows: T[]) =>
    rows.map((r) => (r.dateTouched ? r : { ...r, date }));
