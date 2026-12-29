"use client";

import { isDriverRole } from "@stuttgart/shared/constants/client-account";
import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import {
  computeChartTotals,
  tripDistance,
} from "@stuttgart/shared/running-charts/totals";
import { Lock, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import {
  type AccountOption,
  AccountSelect,
} from "@/components/shared/account-select";
import CalendarPopover, {
  hasUnreadableDate,
} from "@/components/shared/calendar-popover";
import { CheckedField, ProblemCount } from "@/components/shared/checked-field";
import { OptionalMark } from "@/components/shared/optional-mark";
import { PageHeader } from "@/components/shared/page-header";
import { SectionLabel } from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/auth-context";
import { useAccountsMeta } from "@/hooks/use-accounts";
import { useDirty } from "@/hooks/use-dirty";
import { type Problems, useProblems } from "@/hooks/use-problems";
import { ApiError } from "@/lib/api-client";
import { useEmployees } from "@/lib/data/employees";
import {
  createRunningChart,
  type RunningChartDto,
  type RunningChartInput,
  runningChartFormDefaults,
  updateRunningChart,
} from "@/lib/data/running-charts";
import { notifyError, notifySuccess } from "@/lib/helpers/notify";
import {
  guardedNavigate,
  leavePage,
  useLeaveGuard,
} from "@/stores/use-leave-guard";
import { useLookupStore } from "@/stores/use-lookup-store";
import { VehiclePicker } from "../../clients/[id]/components/vehicle-picker";
import {
  formatMoney,
  formatNumber,
  parseDateInput,
  TD,
  TH,
  toDateInput,
  todayValue,
} from "./chart-format";

const NONE = "__none";
const BATA = "Bata";

/** `dateTouched`: false while the row's date still follows the start date. */
type Dated = { date: string; dateTouched: boolean };

type TripRow = Dated & {
  id: string;
  /** The saved trip's ID (kept on save, so cash memos keep pointing at it). */
  tripId: string | null;
  /** Set while the trip is on a cash memo; such a trip can't be removed. */
  cashMemoBillNo: number | null;
  company: string;
  start: string;
  end: string;
  weightTons: string;
  billNo: string;
  crnNo: string;
  startMeter: string;
  endMeter: string;
};
type FuelRow = Dated & {
  id: string;
  litres: string;
  rupees: string;
  meterReading: string;
  /** "" = the default (Petty Cash (Main)). The rupees go to the Fuel account. */
  fromAccountId: string;
};
type AdvanceRow = Dated & {
  id: string;
  voucherNo: string;
  amount: string;
  /** "" = the default (Petty Cash (Main)). Goes to the vehicle's account. */
  fromAccountId: string;
};
type ExpenseRow = Dated & {
  id: string;
  description: string;
  amount: string;
  isBata: boolean;
  /** "" = the default (Vehicle Expenses). Comes from the vehicle's account. */
  toAccountId: string;
};

const uid = () => crypto.randomUUID();
const str = (v: number | null | undefined) =>
  v === null || v === undefined ? "" : String(v);
const num = (v: string) => (v.trim() === "" ? Number.NaN : Number(v));

function newTrip(date: string, previous?: TripRow): TripRow {
  return {
    id: uid(),
    tripId: null,
    cashMemoBillNo: null,
    date,
    dateTouched: false,
    company: previous?.company ?? "",
    start: previous?.end ?? "",
    end: "",
    weightTons: "",
    billNo: "",
    crnNo: "",
    // The next trip usually starts where the last one ended.
    startMeter: previous?.endMeter ?? "",
    endMeter: "",
  };
}
const newFuel = (date: string): FuelRow => ({
  id: uid(),
  date,
  dateTouched: false,
  litres: "",
  rupees: "",
  meterReading: "",
  fromAccountId: "",
});
/** Fuel is optional: a row left empty is ignored rather than rejected. */
const isBlankFuel = (f: FuelRow) =>
  !f.litres.trim() && !f.rupees.trim() && !f.meterReading.trim();
const newAdvance = (date: string): AdvanceRow => ({
  id: uid(),
  date,
  dateTouched: false,
  voucherNo: "",
  amount: "",
  fromAccountId: "",
});
const newExpense = (date: string, isBata = false): ExpenseRow => ({
  id: uid(),
  date,
  dateTouched: false,
  description: isBata ? BATA : "",
  toAccountId: "",
  amount: "",
  isBata,
});

type Props = {
  /** When set, the form edits this chart. */
  chart?: RunningChartDto;
  /** Preselects the vehicle on a new chart (from the vehicle page). */
  initialVehicleId?: string;
};

export default function RunningChartForm({ chart, initialVehicleId }: Props) {
  const router = useRouter();
  const { activeCompany } = useAuth();
  const isEditing = !!chart;
  const vehicles = useLookupStore((s) => s.vehicles).filter(
    (v) => v.entityStatus,
  );
  const { data: allEmployees = [] } = useEmployees(activeCompany ?? "");
  // Only employees with the Driver role can drive or assist (plus whoever a
  // saved chart already names, in case their role changed since).
  const employees = allEmployees.filter(
    (e) =>
      isDriverRole(e.role) ||
      e.id === chart?.driverId ||
      e.id === chart?.assistantId,
  );
  const { accounts } = useAccountsMeta();

  // ── 01 header ──
  const [serialNo, setSerialNo] = useState(() =>
    chart ? formatSequence(chart.serialNo) : "",
  );
  const [serialTouched, setSerialTouched] = useState(isEditing);
  const [nextSerial, setNextSerial] = useState<number | null>(null);
  const [startDate, setStartDate] = useState(() =>
    chart ? toDateInput(chart.startDate) : todayValue(),
  );
  const [vehicleId, setVehicleId] = useState(
    () => chart?.vehicleId ?? initialVehicleId ?? "",
  );
  const [driverId, setDriverId] = useState(() => chart?.driverId ?? "");
  const [assistantId, setAssistantId] = useState(
    () => chart?.assistantId ?? "",
  );

  // ── 02 trips ──
  const [trips, setTrips] = useState<TripRow[]>(() =>
    chart?.trips.length
      ? chart.trips.map((t) => ({
          id: uid(),
          tripId: t.id,
          cashMemoBillNo: t.cashMemoBillNo,
          date: toDateInput(t.date),
          dateTouched: true,
          company: t.company,
          start: t.start,
          end: t.end,
          weightTons: str(t.weightTons),
          billNo: t.billNo,
          crnNo: t.crnNo,
          startMeter: str(t.startMeter),
          endMeter: str(t.endMeter),
        }))
      : [newTrip(todayValue())],
  );

  // ── 03 fuel ──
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
      : [newFuel(todayValue())],
  );
  const [fuelLossLitres, setFuelLossLitres] = useState(() =>
    str(chart?.fuelLossLitres),
  );
  const [fuelLossAmount, setFuelLossAmount] = useState(() =>
    str(chart?.fuelLossAmount),
  );

  // ── 04 expenses ──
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
      : [newAdvance(todayValue())],
  );
  // Defaults shown in the account columns ("" until loaded).
  const [pettyCashId, setPettyCashId] = useState(
    () => chart?.pettyCashAccountId ?? "",
  );
  const [vehicleAccountId, setVehicleAccountId] = useState(
    () => chart?.vehicleAccountId ?? "",
  );
  const [expensesAccountId, setExpensesAccountId] = useState("");
  const [fuelAccount, setFuelAccount] = useState({ id: "", name: "Fuel" });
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
      })) ?? [];
    return rows.some((r) => r.isBata)
      ? rows
      : [
          newExpense(toDateInput(chart?.startDate ?? new Date()), true),
          ...rows,
        ];
  });

  // ── settlement ── picked in the dialog on save; no default account.
  const [settlementAccountId, setSettlementAccountId] = useState(
    () => chart?.settlementAccountId ?? "",
  );
  const [settleOpen, setSettleOpen] = useState(false);
  const [settleError, setSettleError] = useState("");

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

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

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const accountName = (id: string) =>
    accounts.find((a) => a.id === id)?.name ?? "";

  const totals = useMemo(
    () =>
      computeChartTotals({
        trips: trips.map((t) => ({
          startMeter: Number(t.startMeter) || 0,
          endMeter: Number(t.endMeter) || 0,
        })),
        fuel: fuel.map((f) => ({ litres: Number(f.litres) || 0 })),
        advances: advances.map((a) => ({ amount: Number(a.amount) || 0 })),
        expenses: expenses.map((e) => ({ amount: Number(e.amount) || 0 })),
      }),
    [trips, fuel, advances, expenses],
  );

  /** Rows whose date the user hasn't set follow the start date. */
  function changeStartDate(next: string) {
    setStartDate(next);
    const follow = <T extends Dated>(rows: T[]) =>
      rows.map((r) => (r.dateTouched ? r : { ...r, date: next }));
    setTrips(follow);
    setFuel(follow);
    setAdvances(follow);
    setExpenses(follow);
  }

  // Ask before leaving with unsaved changes. The auto-filled serial only
  // counts once the user has typed in it.
  useLeaveGuard(
    useDirty({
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
    }),
  );

  function patchRow<T extends { id: string }>(
    set: React.Dispatch<React.SetStateAction<T[]>>,
    id: string,
    patch: Partial<T>,
  ) {
    set((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }
  function removeRow<T extends { id: string }>(
    set: React.Dispatch<React.SetStateAction<T[]>>,
    id: string,
  ) {
    set((rows) => rows.filter((r) => r.id !== id));
  }

  /** Everything wrong with the form right now, by field. */
  function findProblems(): Problems {
    const found: Problems = {};
    const serial = Number(serialNo);
    if (!Number.isInteger(serial) || serial < 1 || serial > 9999) {
      found.serial = "Enter a number from 0001 to 9999.";
    }
    if (!startDate) found.startDate = "Enter the start date.";
    if (!vehicleId) found.vehicle = "Select the vehicle.";
    if (!driverId) found.driver = "Select the driver.";
    if (assistantId && assistantId === driverId) {
      found.assistant = "The assistant can’t be the driver.";
    }
    if (trips.length === 0) found.form = "Add at least one trip.";
    for (const t of trips) {
      if (!t.start.trim()) found[`${t.id}.start`] = "Enter the start.";
      if (!t.end.trim()) found[`${t.id}.end`] = "Enter the end.";
      if (t.weightTons !== "" && !(num(t.weightTons) >= 0)) {
        found[`${t.id}.weightTons`] = "Enter 0 or more.";
      }
      const isMeter = (v: string) => Number.isInteger(num(v)) && num(v) >= 0;
      if (!isMeter(t.startMeter)) {
        found[`${t.id}.startMeter`] = "Enter a whole number.";
      }
      if (!isMeter(t.endMeter)) {
        found[`${t.id}.endMeter`] = "Enter a whole number.";
      } else if (num(t.endMeter) < num(t.startMeter)) {
        found[`${t.id}.endMeter`] = "Less than the start meter.";
      }
    }
    for (const f of fuel) {
      if (isBlankFuel(f)) continue;
      if (!(num(f.litres) > 0)) found[`${f.id}.litres`] = "Enter the litres.";
      if (f.rupees !== "" && !(num(f.rupees) >= 0)) {
        found[`${f.id}.rupees`] = "Enter 0 or more.";
      }
      if (f.meterReading !== "" && !Number.isInteger(num(f.meterReading))) {
        found[`${f.id}.meterReading`] = "Enter a whole number.";
      }
    }
    if (fuelLossLitres !== "" && !(num(fuelLossLitres) >= 0)) {
      found.fuelLossLitres = "Enter 0 or more.";
    }
    if (fuelLossAmount !== "" && !(num(fuelLossAmount) >= 0)) {
      found.fuelLossAmount = "Enter 0 or more.";
    }
    for (const a of advances) {
      if (!(num(a.amount) > 0)) {
        found[`${a.id}.amount`] = "Enter an amount above 0.";
      }
    }
    for (const e of expenses) {
      if (!e.description.trim()) {
        found[`${e.id}.description`] = "Enter a description.";
      }
      if (!(num(e.amount) >= 0)) {
        found[`${e.id}.amount`] = "Enter an amount, or 0.";
      }
    }
    return found;
  }
  const { count, problem, check } = useProblems(findProblems());

  function toInput(): RunningChartInput {
    const opt = (v: string) => (v.trim() === "" ? null : Number(v));
    return {
      serialNo: Number(serialNo),
      startDate,
      vehicleId,
      driverId,
      assistantId: assistantId || null,
      trips: trips.map((t) => ({
        id: t.tripId,
        date: t.date,
        company: t.company,
        start: t.start,
        end: t.end,
        weightTons: opt(t.weightTons),
        billNo: t.billNo,
        crnNo: t.crnNo,
        startMeter: Number(t.startMeter),
        endMeter: Number(t.endMeter),
      })),
      fuel: fuel
        .filter((f) => !isBlankFuel(f))
        .map((f) => ({
          date: f.date,
          litres: Number(f.litres),
          rupees: opt(f.rupees),
          meterReading: opt(f.meterReading),
          fromAccountId: f.fromAccountId || null,
        })),
      fuelLossLitres: opt(fuelLossLitres),
      fuelLossAmount: opt(fuelLossAmount),
      advances: advances.map((a) => ({
        date: a.date,
        voucherNo: a.voucherNo,
        amount: Number(a.amount),
        fromAccountId: a.fromAccountId || null,
      })),
      expenses: expenses.map((e) => ({
        date: e.date,
        description: e.description,
        amount: Number(e.amount) || 0,
        isBata: e.isBata,
        toAccountId: e.toAccountId || null,
      })),
    };
  }

  /** Save button: a chart with a balance first asks where to settle it. */
  function requestSave() {
    if (!activeCompany) return;
    setError("");
    if (!check() || hasUnreadableDate()) return;
    if (totals.balance === 0) {
      void save(null);
    } else {
      setSettleError("");
      setSettleOpen(true);
    }
  }

  async function save(settleTo: string | null) {
    if (!activeCompany) return;
    const report = settleTo ? setSettleError : setError;
    try {
      setSaving(true);
      report("");
      const input = { ...toInput(), settlementAccountId: settleTo };
      const saved = chart
        ? await updateRunningChart(activeCompany, chart.id, input)
        : await createRunningChart(activeCompany, input);
      leavePage(router, `/running-charts/${saved.id}`);
      notifySuccess(
        `Running chart ${chart ? "saved" : "created"} · ${formatSequence(Number(serialNo))}`,
      );
    } catch (saveError) {
      console.error("Failed to save running chart", saveError);
      report(
        saveError instanceof ApiError
          ? saveError.message
          : "Failed to save the running chart.",
      );
      setSaving(false);
    }
  }

  const backHref = chart
    ? `/running-charts/${chart.id}`
    : initialVehicleId
      ? `/fleet/${initialVehicleId}`
      : "/";
  const vehicleAccountName =
    accountName(vehicleAccountId) || "the vehicle account";
  /** Every picker offers all accounts but the vehicle's own, the other side of each entry. */
  const otherAccounts = accounts.filter((a) => a.id !== vehicleAccountId);
  /** Fuel is paid into the Fuel account, so it can't be paid from it too. */
  const fuelFromAccounts = otherAccounts.filter((a) => a.id !== fuelAccount.id);
  const returned = totals.balance > 0;
  const driverName =
    employees.find((e) => e.id === driverId)?.name ?? "The driver";

  /** A row's date picker; picking a date stops it following the start date. */
  const dateCell = (
    value: string,
    onChange: (patch: { date: string; dateTouched: true }) => void,
  ) => (
    <div className="min-w-40">
      <CalendarPopover
        value={parseDateInput(value)}
        onChange={(date) => {
          if (date) onChange({ date: toDateInput(date), dateTouched: true });
        }}
      />
    </div>
  );
  const removeButton = (onClick: () => void, disabled = false) => (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Remove row"
      className="text-muted-foreground hover:bg-danger-soft hover:text-destructive"
      disabled={disabled}
      onClick={onClick}
    >
      <Trash2 />
    </Button>
  );
  const addButton = (label: string, onClick: () => void) => (
    <Button type="button" variant="outline" size="sm" onClick={onClick}>
      <Plus />
      {label}
    </Button>
  );

  return (
    <div className="page">
      <PageHeader
        back={{
          href: backHref,
          label: chart
            ? `Running chart ${formatSequence(chart.serialNo)}`
            : vehicle && initialVehicleId
              ? vehicle.name
              : "Dashboard",
        }}
        eyebrow={`Journey record · ${vehicle?.name ?? "Running chart"}`}
        lead={isEditing ? "Edit" : "New"}
        title="running chart."
        description={serialNo ? `Serial ${serialNo}` : "Not numbered yet"}
      />

      {/* 01 / Chart */}
      <section className="grid gap-4 px-4 py-5 sm:grid-cols-2 lg:grid-cols-5 md:px-6">
        <div className="sm:col-span-2 lg:col-span-5">
          <SectionLabel>01 / Chart</SectionLabel>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="rc-serial">Serial no</Label>
          <CheckedField message={problem("serial")}>
            <Input
              id="rc-serial"
              inputMode="numeric"
              maxLength={4}
              className="font-mono"
              value={serialNo}
              onChange={(e) => {
                setSerialTouched(true);
                setSerialNo(e.target.value.replace(/\D/g, ""));
              }}
              onBlur={() => {
                if (serialNo && Number(serialNo) > 0) {
                  setSerialNo(formatSequence(Number(serialNo)));
                }
              }}
            />
          </CheckedField>
          {nextSerial !== null && Number(serialNo) !== nextSerial ? (
            <p className="text-xs text-muted-foreground">
              Next free serial is{" "}
              <span className="font-mono">{formatSequence(nextSerial)}</span>.
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <Label>Start date</Label>
          <CalendarPopover
            value={parseDateInput(startDate)}
            onChange={(date) => {
              if (date) changeStartDate(toDateInput(date));
            }}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label>Vehicle</Label>
          <CheckedField message={problem("vehicle")}>
            <VehiclePicker
              value={vehicle?.name ?? ""}
              vehicles={vehicles}
              onChange={(name) => {
                const picked = useLookupStore
                  .getState()
                  .vehicles.find((v) => v.name === name);
                setVehicleId(picked?.id ?? "");
              }}
            />
          </CheckedField>
        </div>
        <div className="flex flex-col gap-2">
          <Label>Driver</Label>
          <Select value={driverId} onValueChange={setDriverId}>
            <CheckedField message={problem("driver")}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select driver" />
              </SelectTrigger>
            </CheckedField>
            <SelectContent>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.name}
                  <span className="text-muted-foreground"> · {e.role}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label>
            Assistant <OptionalMark />
          </Label>
          <Select
            value={assistantId || NONE}
            onValueChange={(v) => setAssistantId(v === NONE ? "" : v)}
          >
            <CheckedField message={problem("assistant")}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="None" />
              </SelectTrigger>
            </CheckedField>
            <SelectContent>
              <SelectItem value={NONE}>None</SelectItem>
              {employees
                .filter((e) => e.id !== driverId)
                .map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name}
                    <span className="text-muted-foreground"> · {e.role}</span>
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      </section>

      {/* 02 / Trip details */}
      <section className="flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
          <SectionLabel>02 / Trip details</SectionLabel>
          {addButton("Add trip", () =>
            setTrips((rows) => [
              ...rows,
              newTrip(startDate, rows[rows.length - 1]),
            ]),
          )}
        </div>
        <div className="overflow-auto border-t">
          <table className="w-full min-w-max text-sm">
            <thead className="bg-surface-muted">
              <tr>
                <th className={TH}>Trip</th>
                <th className={TH}>Date</th>
                <th className={TH}>
                  Company <OptionalMark />
                </th>
                <th className={TH}>Start</th>
                <th className={TH}>End</th>
                <th className={TH}>
                  Weight (t) <OptionalMark />
                </th>
                <th className={TH}>
                  Bill no <OptionalMark />
                </th>
                <th className={TH}>
                  CRN no <OptionalMark />
                </th>
                <th className={`${TH} border-l`}>Start meter</th>
                <th className={TH}>End meter</th>
                <th className={TH}>Km</th>
                <th className="w-12 border-b pr-4 md:pr-6" />
              </tr>
            </thead>
            <tbody>
              {trips.map((t, i) => {
                const set = (patch: Partial<TripRow>) =>
                  patchRow(setTrips, t.id, patch);
                return (
                  <tr key={t.id} className="border-b align-top">
                    <td className={`${TD} pt-4 font-mono tabular-nums`}>
                      {i + 1}
                    </td>
                    <td className={TD}>{dateCell(t.date, set)}</td>
                    <td className={TD}>
                      <Input
                        className="min-w-36"
                        value={t.company}
                        onChange={(e) => set({ company: e.target.value })}
                      />
                    </td>
                    <td className={TD}>
                      <CheckedField message={problem(`${t.id}.start`)}>
                        <Input
                          className="min-w-28"
                          value={t.start}
                          placeholder="From"
                          onChange={(e) => set({ start: e.target.value })}
                        />
                      </CheckedField>
                    </td>
                    <td className={TD}>
                      <CheckedField message={problem(`${t.id}.end`)}>
                        <Input
                          className="min-w-28"
                          value={t.end}
                          placeholder="To"
                          onChange={(e) => set({ end: e.target.value })}
                        />
                      </CheckedField>
                    </td>
                    <td className={TD}>
                      <CheckedField message={problem(`${t.id}.weightTons`)}>
                        <Input
                          type="number"
                          step="0.001"
                          min="0"
                          className="w-24 text-right font-mono"
                          value={t.weightTons}
                          onChange={(e) => set({ weightTons: e.target.value })}
                        />
                      </CheckedField>
                    </td>
                    <td className={TD}>
                      <Input
                        className="w-28 font-mono"
                        value={t.billNo}
                        onChange={(e) => set({ billNo: e.target.value })}
                      />
                    </td>
                    <td className={TD}>
                      <Input
                        className="w-28 font-mono"
                        value={t.crnNo}
                        onChange={(e) => set({ crnNo: e.target.value })}
                      />
                    </td>
                    <td className={`${TD} border-l bg-surface-muted/50`}>
                      <CheckedField message={problem(`${t.id}.startMeter`)}>
                        <Input
                          type="number"
                          step="1"
                          min="0"
                          className="w-28 text-right font-mono"
                          value={t.startMeter}
                          onChange={(e) => set({ startMeter: e.target.value })}
                        />
                      </CheckedField>
                    </td>
                    <td className={`${TD} bg-surface-muted/50`}>
                      <CheckedField message={problem(`${t.id}.endMeter`)}>
                        <Input
                          type="number"
                          step="1"
                          min="0"
                          className="w-28 text-right font-mono"
                          value={t.endMeter}
                          onChange={(e) => set({ endMeter: e.target.value })}
                        />
                      </CheckedField>
                    </td>
                    <td
                      className={`${TD} bg-surface-muted/50 pt-4 text-right font-mono tabular-nums text-muted-foreground`}
                    >
                      {t.startMeter && t.endMeter
                        ? tripDistance({
                            startMeter: Number(t.startMeter),
                            endMeter: Number(t.endMeter),
                          })
                        : "–"}
                    </td>
                    <td className="py-2 pr-4 md:pr-6">
                      {t.cashMemoBillNo !== null ? (
                        <span
                          className="flex size-8 items-center justify-center text-muted-foreground"
                          title={`On cash memo ${formatSequence(t.cashMemoBillNo)}; remove it from the memo first`}
                        >
                          <Lock className="size-3.5" />
                          <span className="sr-only">
                            On cash memo {formatSequence(t.cashMemoBillNo)}
                          </span>
                        </span>
                      ) : (
                        removeButton(
                          () => removeRow(setTrips, t.id),
                          trips.length === 1,
                        )
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 03 / Fuel */}
      <section className="flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
          <SectionLabel>03 / Fuel</SectionLabel>
          {addButton("Add fuel", () =>
            setFuel((rows) => [...rows, newFuel(startDate)]),
          )}
        </div>
        <div className="overflow-auto border-t">
          <table className="w-full min-w-max text-sm">
            <thead className="bg-surface-muted">
              <tr>
                <th className={TH}>Date</th>
                <th className={TH}>Litres</th>
                <th className={TH}>
                  Rupees <OptionalMark />
                </th>
                <th className={TH}>
                  Meter reading <OptionalMark />
                </th>
                <th className={`${TH} border-l`}>
                  From account → {fuelAccount.name}
                </th>
                <th className="w-12 border-b pr-4 md:pr-6" />
              </tr>
            </thead>
            <tbody>
              {fuel.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="border-b px-4 py-4 text-muted-foreground md:px-6"
                  >
                    No fuel recorded.
                  </td>
                </tr>
              ) : null}
              {fuel.map((f) => {
                const set = (patch: Partial<FuelRow>) =>
                  patchRow(setFuel, f.id, patch);
                return (
                  <tr key={f.id} className="border-b align-top">
                    <td className={TD}>{dateCell(f.date, set)}</td>
                    <td className={TD}>
                      <CheckedField message={problem(`${f.id}.litres`)}>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          className="w-28 text-right font-mono"
                          value={f.litres}
                          onChange={(e) => set({ litres: e.target.value })}
                        />
                      </CheckedField>
                    </td>
                    <td className={TD}>
                      <CheckedField message={problem(`${f.id}.rupees`)}>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          className="w-32 text-right font-mono"
                          value={f.rupees}
                          onChange={(e) => set({ rupees: e.target.value })}
                        />
                      </CheckedField>
                    </td>
                    <td className={TD}>
                      <CheckedField message={problem(`${f.id}.meterReading`)}>
                        <Input
                          type="number"
                          step="1"
                          min="0"
                          className="w-32 text-right font-mono"
                          value={f.meterReading}
                          onChange={(e) =>
                            set({ meterReading: e.target.value })
                          }
                        />
                      </CheckedField>
                    </td>
                    <td className={`${TD} border-l bg-surface-muted/50`}>
                      <div className="w-56">
                        <AccountPicker
                          label="From account"
                          value={f.fromAccountId || pettyCashId}
                          accounts={fuelFromAccounts}
                          onChange={(fromAccountId) => set({ fromAccountId })}
                        />
                      </div>
                    </td>
                    <td className="py-2 pr-4 md:pr-6">
                      {removeButton(() => removeRow(setFuel, f.id))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="grid gap-4 px-4 py-5 sm:grid-cols-2 lg:grid-cols-5 md:px-6">
          <Stat
            label="Total distance"
            value={`${formatNumber(totals.totalDistance, 0)} km`}
          />
          <Stat
            label="Total fuel"
            value={`${formatNumber(totals.totalFuel)} L`}
          />
          <Stat
            label="Litres / km"
            value={
              totals.litresPerKm === null
                ? "–"
                : formatNumber(totals.litresPerKm, 3)
            }
          />
          <div className="flex flex-col gap-2">
            <Label htmlFor="rc-loss-l">
              Fuel loss, litres <OptionalMark />
            </Label>
            <CheckedField message={problem("fuelLossLitres")}>
              <Input
                id="rc-loss-l"
                type="number"
                step="0.01"
                min="0"
                className="text-right font-mono"
                value={fuelLossLitres}
                onChange={(e) => setFuelLossLitres(e.target.value)}
              />
            </CheckedField>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="rc-loss-a">
              Fuel loss, amount <OptionalMark />
            </Label>
            <CheckedField message={problem("fuelLossAmount")}>
              <Input
                id="rc-loss-a"
                type="number"
                step="0.01"
                min="0"
                className="text-right font-mono"
                value={fuelLossAmount}
                onChange={(e) => setFuelLossAmount(e.target.value)}
              />
            </CheckedField>
          </div>
        </div>
      </section>

      {/* 04 / Expenses */}
      <section className="flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
          <SectionLabel>04 / Expenses · Given to driver</SectionLabel>
          {addButton("Add advance", () =>
            setAdvances((rows) => [...rows, newAdvance(startDate)]),
          )}
        </div>
        <div className="overflow-auto border-t">
          <table className="w-full min-w-max text-sm">
            <thead className="bg-surface-muted">
              <tr>
                <th className={TH}>Date</th>
                <th className={TH}>
                  Voucher no <OptionalMark />
                </th>
                <th className={TH}>Amount</th>
                <th className={`${TH} border-l`}>
                  From account → {vehicleAccountName}
                </th>
                <th className="w-12 border-b pr-4 md:pr-6" />
              </tr>
            </thead>
            <tbody>
              {advances.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="border-b px-4 py-4 text-muted-foreground md:px-6"
                  >
                    Nothing given to the driver.
                  </td>
                </tr>
              ) : null}
              {advances.map((a) => {
                const set = (patch: Partial<AdvanceRow>) =>
                  patchRow(setAdvances, a.id, patch);
                return (
                  <tr key={a.id} className="border-b align-top">
                    <td className={TD}>{dateCell(a.date, set)}</td>
                    <td className={TD}>
                      <Input
                        className="w-32 font-mono"
                        value={a.voucherNo}
                        onChange={(e) => set({ voucherNo: e.target.value })}
                      />
                    </td>
                    <td className={TD}>
                      <CheckedField message={problem(`${a.id}.amount`)}>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          className="w-36 text-right font-mono"
                          value={a.amount}
                          onChange={(e) => set({ amount: e.target.value })}
                        />
                      </CheckedField>
                    </td>
                    <td className={`${TD} border-l bg-surface-muted/50`}>
                      <div className="w-56">
                        <AccountPicker
                          label="From account"
                          value={a.fromAccountId || pettyCashId}
                          accounts={otherAccounts}
                          onChange={(fromAccountId) => set({ fromAccountId })}
                        />
                      </div>
                    </td>
                    <td className="py-2 pr-4 md:pr-6">
                      {removeButton(() => removeRow(setAdvances, a.id))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between gap-3 border-t px-4 py-3 md:px-6">
          <SectionLabel>Spent by driver</SectionLabel>
          {addButton("Add expense", () =>
            setExpenses((rows) => [...rows, newExpense(startDate)]),
          )}
        </div>
        <div className="overflow-auto border-t">
          <table className="w-full min-w-max text-sm">
            <thead className="bg-surface-muted">
              <tr>
                <th className={TH}>Date</th>
                <th className={TH}>Description</th>
                <th className={TH}>Amount</th>
                <th className={`${TH} border-l`}>
                  {vehicleAccountName} → To account
                </th>
                <th className="w-12 border-b pr-4 md:pr-6" />
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => {
                const set = (patch: Partial<ExpenseRow>) =>
                  patchRow(setExpenses, e.id, patch);
                return (
                  <tr key={e.id} className="border-b align-top">
                    <td className={TD}>{dateCell(e.date, set)}</td>
                    <td className={TD}>
                      <CheckedField message={problem(`${e.id}.description`)}>
                        <Input
                          className="min-w-64"
                          value={e.description}
                          placeholder={e.isBata ? BATA : "Description"}
                          onChange={(ev) =>
                            set({ description: ev.target.value })
                          }
                        />
                      </CheckedField>
                    </td>
                    <td className={TD}>
                      <CheckedField message={problem(`${e.id}.amount`)}>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          className="w-36 text-right font-mono"
                          value={e.amount}
                          onChange={(ev) => set({ amount: ev.target.value })}
                        />
                      </CheckedField>
                    </td>
                    <td className={`${TD} border-l bg-surface-muted/50`}>
                      <div className="w-56">
                        <AccountPicker
                          label="To account"
                          value={e.toAccountId || expensesAccountId}
                          accounts={otherAccounts}
                          onChange={(toAccountId) => set({ toAccountId })}
                        />
                      </div>
                    </td>
                    <td className="py-2 pr-4 md:pr-6">
                      {removeButton(
                        () => removeRow(setExpenses, e.id),
                        e.isBata,
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex px-4 py-5 md:px-6">
          <dl className="w-full max-w-md divide-y rounded-md border text-sm md:ml-auto">
            <Row label="Given to driver" value={totals.totalAdvances} />
            <Row label="Total cost" value={totals.totalExpenses} />
            <div className="flex items-baseline justify-between gap-4 bg-surface-muted px-4 py-3">
              <dt className="font-medium">
                {totals.balance >= 0 ? "Left with driver" : "Driver is short"}
              </dt>
              <dd className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-muted-foreground">
                  LKR
                </span>
                <span className="font-mono text-2xl font-light tabular-nums">
                  {formatMoney(Math.abs(totals.balance))}
                </span>
              </dd>
            </div>
            <p className="px-4 py-2 text-xs text-muted-foreground">
              {totals.balance > 0
                ? `Returned from ${vehicleAccountName} to the account you pick when you save.`
                : totals.balance < 0
                  ? `Paid to ${vehicleAccountName} from the account you pick when you save.`
                  : "Nothing to settle."}
            </p>
          </dl>
        </div>
      </section>

      <div className="sticky bottom-4 z-10 mt-auto flex flex-col gap-3 px-4 py-3 shadow-card sm:flex-row sm:items-center sm:justify-between md:px-6">
        {error || problem("form") ? (
          <p role="alert" className="text-sm text-destructive">
            {error || problem("form")}
          </p>
        ) : count > 0 ? (
          <ProblemCount count={count} />
        ) : (
          <p className="font-mono text-xs tabular-nums text-muted-foreground">
            {trips.length} {trips.length === 1 ? "trip" : "trips"} ·{" "}
            {formatNumber(totals.totalDistance, 0)} km · LKR{" "}
            {formatMoney(totals.totalExpenses)}
          </p>
        )}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={() => guardedNavigate(() => leavePage(router, backHref))}
          >
            Cancel
          </Button>
          <Button type="button" disabled={saving} onClick={requestSave}>
            {saving
              ? "Saving…"
              : isEditing
                ? "Save changes"
                : "Create running chart"}
          </Button>
        </div>
      </div>

      <ConfirmationDialog
        open={settleOpen}
        onOpenChange={(next) => {
          if (saving) return;
          setSettleOpen(next);
        }}
        onConfirm={() => void save(settlementAccountId)}
        keepOpen
        pending={saving}
        destructive={false}
        confirmDisabled={!settlementAccountId}
        eyebrow={`Settle · Running chart ${serialNo}`}
        lead={returned ? "Return" : "Pay"}
        title={`LKR ${formatMoney(Math.abs(totals.balance))}`}
        description={
          returned
            ? `${driverName} has LKR ${formatMoney(totals.balance)} left over. Which account takes it back? It's credited, and ${vehicleAccountName} is debited.`
            : `${driverName} is short LKR ${formatMoney(-totals.balance)}. Which account pays it? It's debited, and ${vehicleAccountName} is credited.`
        }
        confirmLabel={
          saving
            ? "Saving…"
            : isEditing
              ? "Save changes"
              : "Create running chart"
        }
        cancelLabel="Back"
      >
        <div className="flex flex-col gap-2">
          <Label>{returned ? "Return to account" : "Pay from account"}</Label>
          <AccountPicker
            label={returned ? "Return to account" : "Pay from account"}
            value={settlementAccountId}
            accounts={otherAccounts}
            onChange={setSettlementAccountId}
          />
          {settleError ? (
            <p className="text-sm text-destructive">{settleError}</p>
          ) : null}
        </div>
      </ConfirmationDialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{label}</span>
      <span className="flex h-9 items-center font-mono tabular-nums">
        {value}
      </span>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono tabular-nums">{formatMoney(value)}</dd>
    </div>
  );
}

function AccountPicker({
  value,
  accounts,
  onChange,
  label,
}: {
  value: string;
  accounts: AccountOption[];
  onChange: (id: string) => void;
  /** Accessible name when there's no visible label. */
  label?: string;
}) {
  return (
    <AccountSelect
      value={value}
      onValueChange={onChange}
      accounts={accounts}
      aria-label={label}
    />
  );
}
