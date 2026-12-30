"use client";

import { isDriverRole } from "@stuttgart/shared/constants/client-account";
import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { computeChartTotals } from "@stuttgart/shared/running-charts/totals";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useAccountsMeta } from "@/hooks/use-accounts";
import type { Problems } from "@/hooks/use-problems";
import { useEmployees } from "@/lib/data/employees";
import {
  type RunningChartDto,
  type RunningChartInput,
  runningChartFormDefaults,
} from "@/lib/data/running-charts";
import type { ChartDraft } from "@/lib/data/trip-record-drafts";
import { notifyError } from "@/lib/helpers/notify";
import { useLookupStore } from "@/stores/use-lookup-store";
import {
  type Dated,
  draftTrip,
  followDate,
  newTrip,
  num,
  optionalNumber,
  savedTrip,
  str,
  type TripRow,
  tripInput,
  tripProblems,
  uid,
} from "../../trip-records/components/trip-rows";
import { toDateInput, todayValue } from "./chart-format";

export const BATA = "Bata";

export type FuelRow = Dated & {
  id: string;
  litres: string;
  rupees: string;
  meterReading: string;
  /** "" = the default (Petty Cash (Main)). The rupees go to the Fuel account. */
  fromAccountId: string;
};
export type AdvanceRow = Dated & {
  id: string;
  voucherNo: string;
  amount: string;
  /** "" = the default (Petty Cash (Main)). Goes to the vehicle's account. */
  fromAccountId: string;
};
export type ExpenseRow = Dated & {
  id: string;
  description: string;
  amount: string;
  isBata: boolean;
  /** "" = the default (Vehicle Expenses). Comes from the vehicle's account. */
  toAccountId: string;
};

export const newFuel = (date: string): FuelRow => ({
  id: uid(),
  date,
  dateTouched: false,
  litres: "",
  rupees: "",
  meterReading: "",
  fromAccountId: "",
});
export const newAdvance = (date: string): AdvanceRow => ({
  id: uid(),
  date,
  dateTouched: false,
  voucherNo: "",
  amount: "",
  fromAccountId: "",
});
export const newExpense = (date: string, isBata = false): ExpenseRow => ({
  id: uid(),
  date,
  dateTouched: false,
  description: isBata ? BATA : "",
  toAccountId: "",
  amount: "",
  isBata,
});

export const duplicateFuel = (f: FuelRow): FuelRow => ({
  ...f,
  id: uid(),
  meterReading: "",
});
export const duplicateAdvance = (a: AdvanceRow): AdvanceRow => ({
  ...a,
  id: uid(),
  voucherNo: "",
});
/** Every chart keeps its one Bata row; a copy of it is an ordinary expense. */
export const duplicateExpense = (e: ExpenseRow): ExpenseRow => ({
  ...e,
  id: uid(),
  isBata: false,
});

/** Rows left empty are ignored rather than rejected. */
export const isBlankFuel = (f: FuelRow) =>
  !f.litres.trim() && !f.rupees.trim() && !f.meterReading.trim();
export const isBlankAdvance = (a: AdvanceRow) =>
  !a.voucherNo.trim() && !a.amount.trim();
export const isBlankExpense = (e: ExpenseRow) =>
  !e.isBata && !e.description.trim() && !e.amount.trim();

export const CHART_STEPS = [
  { key: "details", label: "Details" },
  { key: "trips", label: "Trips" },
  { key: "fuel", label: "Fuel" },
  { key: "cash", label: "Driver’s cash" },
  { key: "review", label: "Review" },
] as const;
export type ChartStep = (typeof CHART_STEPS)[number]["key"];

/** Totals of what's typed so far; anything unreadable counts as 0. */
const typedTotals = (typed: {
  trips: { startMeter: string; endMeter: string }[];
  fuel: { litres: string }[];
  advances: { amount: string }[];
  expenses: { amount: string }[];
}) =>
  computeChartTotals({
    trips: typed.trips.map((t) => ({
      startMeter: Number(t.startMeter) || 0,
      endMeter: Number(t.endMeter) || 0,
    })),
    fuel: typed.fuel.map((f) => ({ litres: Number(f.litres) || 0 })),
    advances: typed.advances.map((a) => ({ amount: Number(a.amount) || 0 })),
    expenses: typed.expenses.map((e) => ({ amount: Number(e.amount) || 0 })),
  });

/** A row kept in a draft, ready for the form. */
const draftRow = <T extends { date: string }>(row: T) => ({
  ...row,
  id: uid(),
  date: row.date || todayValue(),
});

/** Everything typed into a running chart, kept while the steps change. */
export function useChartForm(
  chart: RunningChartDto | undefined,
  initialVehicleId: string | undefined,
  /** What to start a new chart from. */
  draft: ChartDraft | undefined,
) {
  const { activeCompany } = useAuth();
  const isEditing = !!chart;
  const vehicles = useLookupStore((s) => s.vehicles).filter(
    (v) => v.entityStatus,
  );
  const { data: loadedEmployees } = useEmployees(activeCompany ?? "");
  const allEmployees = loadedEmployees ?? [];
  // Only employees with the Driver role can drive or assist (plus whoever a
  // saved chart already names, in case their role changed since).
  const employees = allEmployees.filter(
    (e) =>
      isDriverRole(e.role) ||
      e.id === chart?.driverId ||
      e.id === chart?.assistantId,
  );
  const { accounts } = useAccountsMeta();

  // ── details ──
  const [serialNo, setSerialNo] = useState(() =>
    chart ? formatSequence(chart.serialNo) : (draft?.serialNo ?? ""),
  );
  const [serialTouched, setSerialTouched] = useState(
    isEditing || !!draft?.serialNo,
  );
  const [nextSerial, setNextSerial] = useState<number | null>(null);
  const [startDate, setStartDate] = useState(() =>
    chart ? toDateInput(chart.startDate) : draft?.startDate || todayValue(),
  );
  const [vehicleId, setVehicleId] = useState(
    () => chart?.vehicleId ?? draft?.vehicleId ?? initialVehicleId ?? "",
  );
  const [driverId, setDriverId] = useState(
    () => chart?.driverId ?? draft?.driverId ?? "",
  );
  const [assistantId, setAssistantId] = useState(
    () => chart?.assistantId ?? draft?.assistantId ?? "",
  );

  // ── trips ──
  const [trips, setTrips] = useState<TripRow[]>(() =>
    chart?.trips.length
      ? chart.trips.map(savedTrip)
      : draft?.trips.length
        ? draft.trips.map(draftTrip)
        : [newTrip(todayValue())],
  );

  // ── fuel ──
  const [fuel, setFuel] = useState<FuelRow[]>(() =>
    chart
      ? chart.fuel.map((f) => ({
          id: uid(),
          date: toDateInput(f.date),
          dateTouched: true,
          litres: str(f.litres),
          rupees: str(f.rupees),
          meterReading: str(f.meterReading),
          fromAccountId: f.fromAccountId,
        }))
      : (draft?.fuel.map(draftRow) ?? [newFuel(todayValue())]),
  );
  const [fuelLossLitres, setFuelLossLitres] = useState(() =>
    chart ? str(chart.fuelLossLitres) : (draft?.fuelLossLitres ?? ""),
  );
  const [fuelLossAmount, setFuelLossAmount] = useState(() =>
    chart ? str(chart.fuelLossAmount) : (draft?.fuelLossAmount ?? ""),
  );

  // ── driver's cash ──
  const [advances, setAdvances] = useState<AdvanceRow[]>(() =>
    chart
      ? chart.advances.map((a) => ({
          id: uid(),
          date: toDateInput(a.date),
          dateTouched: true,
          voucherNo: a.voucherNo,
          amount: str(a.amount),
          fromAccountId: a.fromAccountId,
        }))
      : (draft?.advances.map(draftRow) ?? [newAdvance(todayValue())]),
  );
  const [expenses, setExpenses] = useState<ExpenseRow[]>(() => {
    const rows =
      chart?.expenses.map((e) => ({
        id: uid(),
        date: toDateInput(e.date),
        dateTouched: true,
        description: e.description,
        amount: str(e.amount),
        isBata: e.isBata,
        toAccountId: e.toAccountId,
      })) ??
      draft?.expenses.map(draftRow) ??
      [];
    return rows.some((r) => r.isBata)
      ? rows
      : [
          newExpense(toDateInput(chart?.startDate ?? new Date()), true),
          ...rows,
        ];
  });

  // Defaults shown in the account columns ("" until loaded).
  const [pettyCashId, setPettyCashId] = useState(
    () => chart?.pettyCashAccountId ?? "",
  );
  const [vehicleAccountId, setVehicleAccountId] = useState(
    () => chart?.vehicleAccountId ?? "",
  );
  const [expensesAccountId, setExpensesAccountId] = useState("");
  const [fuelAccount, setFuelAccount] = useState({ id: "", name: "Fuel" });

  const totals = useMemo(
    () => typedTotals({ trips, fuel, advances, expenses }),
    [trips, fuel, advances, expenses],
  );

  // ── settlement ── no default account. The pick only stands while the money
  // still goes the same way: an account taking cash back isn't assumed to pay.
  const [settlement, setSettlement] = useState(() => ({
    accountId: chart?.settlementAccountId ?? draft?.settlementAccountId ?? "",
    direction: Math.sign(
      chart
        ? computeChartTotals(chart).balance
        : draft
          ? typedTotals(draft).balance
          : 0,
    ),
  }));
  const direction = Math.sign(totals.balance);
  const settlementAccountId =
    direction !== 0 && settlement.direction === direction
      ? settlement.accountId
      : "";
  const setSettlementAccountId = (accountId: string) =>
    setSettlement({ accountId, direction });

  // Next serial, Petty Cash (Main) and the vehicle's account.
  useEffect(() => {
    if (!activeCompany) return;
    let cancelled = false;
    runningChartFormDefaults(activeCompany, vehicleId || undefined)
      .then((defaults) => {
        if (cancelled) return;
        setPettyCashId(defaults.pettyCashAccountId);
        setExpensesAccountId(defaults.vehicleExpensesAccountId);
        setFuelAccount({
          id: defaults.fuelAccountId,
          name: defaults.fuelAccountName,
        });
        setVehicleAccountId(defaults.vehicleAccountId ?? "");
        if (!isEditing) setNextSerial(defaults.nextSerialNo);
      })
      .catch((loadError) => {
        console.error("Failed to load running chart defaults", loadError);
        if (cancelled) return;
        notifyError(
          "Couldn’t load this running chart’s accounts and next number. Reload the page before saving.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [activeCompany, vehicleId, isEditing]);

  useEffect(() => {
    if (nextSerial !== null && !serialTouched) {
      setSerialNo(formatSequence(nextSerial));
    }
  }, [nextSerial, serialTouched]);

  function changeSerial(value: string) {
    setSerialTouched(true);
    setSerialNo(value);
  }

  /** Rows whose date the user hasn't set follow the start date. */
  function changeStartDate(next: string) {
    setStartDate(next);
    const follow = followDate(next);
    setTrips(follow);
    setFuel(follow);
    setAdvances(follow);
    setExpenses(follow);
  }

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name;
  const vehicleAccountName =
    accountName(vehicleAccountId) || "the vehicle account";
  /** Every picker offers all accounts but the vehicle's own, the other side of each entry. */
  const otherAccounts = accounts.filter((a) => a.id !== vehicleAccountId);

  /** Everything wrong with the form right now, by step and field. */
  function findProblems(): Record<ChartStep, Problems> {
    const details: Problems = {};
    const serial = Number(serialNo);
    if (!Number.isInteger(serial) || serial < 1 || serial > 9999) {
      details.serial = "Enter a number from 0001 to 9999.";
    }
    if (!vehicleId) details.vehicle = "Select the vehicle.";
    if (!driverId) details.driver = "Select the driver.";
    if (assistantId && assistantId === driverId) {
      details.assistant = "The assistant can’t be the driver.";
    }

    const tripsWrong: Problems = Object.assign(
      {},
      ...trips.map((t) => tripProblems(t, "chart")),
    );

    const fuelWrong: Problems = {};
    for (const f of fuel) {
      if (isBlankFuel(f)) continue;
      if (!(num(f.litres) > 0)) {
        fuelWrong[`${f.id}.litres`] = "Enter the litres.";
      }
      if (f.rupees !== "" && !(num(f.rupees) >= 0)) {
        fuelWrong[`${f.id}.rupees`] = "Enter 0 or more.";
      }
      if (f.meterReading !== "" && !Number.isInteger(num(f.meterReading))) {
        fuelWrong[`${f.id}.meterReading`] = "Enter a whole number.";
      }
    }
    if (fuelLossLitres !== "" && !(num(fuelLossLitres) >= 0)) {
      fuelWrong.fuelLossLitres = "Enter 0 or more.";
    }
    if (fuelLossAmount !== "" && !(num(fuelLossAmount) >= 0)) {
      fuelWrong.fuelLossAmount = "Enter 0 or more.";
    }

    const cash: Problems = {};
    for (const a of advances) {
      if (!isBlankAdvance(a) && !(num(a.amount) > 0)) {
        cash[`${a.id}.amount`] = "Enter an amount above 0.";
      }
    }
    for (const e of expenses) {
      if (isBlankExpense(e)) continue;
      if (!e.description.trim()) {
        cash[`${e.id}.description`] = "Enter a description.";
      }
      // An empty Bata means none was paid.
      const amount = e.isBata && !e.amount.trim() ? 0 : num(e.amount);
      if (!(amount >= 0)) cash[`${e.id}.amount`] = "Enter an amount, or 0.";
    }

    const review: Problems = {};
    if (totals.balance !== 0 && !settlementAccountId) {
      review.settlement = "Choose an account.";
    }
    return { details, trips: tripsWrong, fuel: fuelWrong, cash, review };
  }

  function toInput(): RunningChartInput {
    return {
      serialNo: Number(serialNo),
      startDate,
      vehicleId,
      driverId,
      assistantId: assistantId || null,
      trips: trips.map((t) => ({
        ...tripInput(t),
        startMeter: Number(t.startMeter),
        endMeter: Number(t.endMeter),
      })),
      fuel: fuel
        .filter((f) => !isBlankFuel(f))
        .map((f) => ({
          date: f.date,
          litres: Number(f.litres),
          rupees: optionalNumber(f.rupees),
          meterReading: optionalNumber(f.meterReading),
          fromAccountId: f.fromAccountId || null,
        })),
      fuelLossLitres: optionalNumber(fuelLossLitres),
      fuelLossAmount: optionalNumber(fuelLossAmount),
      advances: advances
        .filter((a) => !isBlankAdvance(a))
        .map((a) => ({
          date: a.date,
          voucherNo: a.voucherNo,
          amount: Number(a.amount),
          fromAccountId: a.fromAccountId || null,
        })),
      expenses: expenses
        .filter((e) => !isBlankExpense(e))
        .map((e) => ({
          date: e.date,
          description: e.description,
          amount: Number(e.amount) || 0,
          isBata: e.isBata,
          toAccountId: e.toAccountId || null,
        })),
      settlementAccountId: settlementAccountId || null,
    };
  }

  /** The form as typed, to finish later. */
  function toDraft(step: number, reached: number): ChartDraft {
    return {
      serialNo: serialTouched ? serialNo : "",
      startDate,
      vehicleId,
      driverId,
      assistantId,
      trips,
      fuel,
      fuelLossLitres,
      fuelLossAmount,
      advances,
      expenses,
      settlementAccountId,
      step,
      reached,
    };
  }

  return {
    serialNo,
    changeSerial,
    nextSerial,
    startDate,
    changeStartDate,
    vehicles,
    vehicle,
    vehicleId,
    setVehicleId,
    employees,
    /** Loaded, and nobody can be picked. */
    noDrivers: !!loadedEmployees && employees.length === 0,
    driverId,
    setDriverId,
    assistantId,
    setAssistantId,
    trips,
    setTrips,
    fuel,
    setFuel,
    fuelLossLitres,
    setFuelLossLitres,
    fuelLossAmount,
    setFuelLossAmount,
    advances,
    setAdvances,
    expenses,
    setExpenses,
    pettyCashId,
    pettyCashName: accountName(pettyCashId) || "Petty Cash (Main)",
    expensesAccountId,
    expensesAccountName: accountName(expensesAccountId) || "Vehicle Expenses",
    fuelAccount,
    vehicleAccountName,
    otherAccounts,
    settlementAccountId,
    setSettlementAccountId,
    totals,
    findProblems,
    toInput,
    toDraft,
    /** For `useDirty`. The auto-filled serial only counts once it's typed in. */
    snapshot: {
      serial: serialTouched ? serialNo : null,
      startDate,
      vehicleId,
      driverId,
      assistantId,
      trips,
      fuel,
      fuelLossLitres,
      fuelLossAmount,
      advances,
      expenses,
      settlement,
    },
  };
}

export type ChartForm = ReturnType<typeof useChartForm>;
export type StepProps = {
  form: ChartForm;
  problem: (key: string) => string | undefined;
};
