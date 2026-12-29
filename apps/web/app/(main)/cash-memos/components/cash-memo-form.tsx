"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { CHART_STATUS_LABEL } from "@stuttgart/shared/running-charts/status";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import CalendarPopover, {
  hasUnreadableDate,
} from "@/components/shared/calendar-popover";
import { CheckedField, ProblemCount } from "@/components/shared/checked-field";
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
import { useDirty } from "@/hooks/use-dirty";
import { type Problems, useProblems } from "@/hooks/use-problems";
import { ApiError } from "@/lib/api-client";
import {
  type CashMemoDto,
  cashMemoFormDefaults,
  createCashMemo,
  updateCashMemo,
  useAssignableCharts,
} from "@/lib/data/cash-memos";
import { useClients } from "@/lib/data/clients";
import { formatDate } from "@/lib/helpers/format-date";
import { notifyError, notifySuccess } from "@/lib/helpers/notify";
import {
  guardedNavigate,
  leavePage,
  useLeaveGuard,
} from "@/stores/use-leave-guard";
import { useLookupStore } from "@/stores/use-lookup-store";
import { VehiclePicker } from "../../clients/[id]/components/vehicle-picker";
import {
  formatNumber,
  parseDateInput,
  TD,
  TH,
  toDateInput,
  todayValue,
} from "../../running-charts/components/chart-format";

/** One table row: a running chart, then one of its trips. */
type MemoRow = { id: string; chartId: string; tripId: string };

const newRow = (): MemoRow => ({
  id: crypto.randomUUID(),
  chartId: "",
  tripId: "",
});

type Props = {
  /** When set, the form edits this memo. */
  memo?: CashMemoDto;
};

export default function CashMemoForm({ memo }: Props) {
  const router = useRouter();
  const { activeCompany } = useAuth();
  const isEditing = !!memo;
  const vehicles = useLookupStore((s) => s.vehicles).filter(
    (v) => v.entityStatus,
  );
  const { data: allClients = [] } = useClients(activeCompany ?? "");
  const clients = useMemo(
    () =>
      allClients
        .filter((c) => c.status === "active" || c.id === memo?.clientId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [allClients, memo?.clientId],
  );

  const [billNo, setBillNo] = useState(() =>
    memo ? formatSequence(memo.billNo) : "",
  );
  const [billTouched, setBillTouched] = useState(isEditing);
  const [nextBillNo, setNextBillNo] = useState<number | null>(null);
  const [date, setDate] = useState(() =>
    memo ? toDateInput(memo.date) : todayValue(),
  );
  const [vehicleId, setVehicleId] = useState(() => memo?.vehicleId ?? "");
  const [clientId, setClientId] = useState(() => memo?.clientId ?? "");
  const [rows, setRows] = useState<MemoRow[]>(() =>
    memo?.trips.length
      ? memo.trips.map((t) => ({
          id: crypto.randomUUID(),
          chartId: t.chartId,
          tripId: t.id,
        }))
      : [newRow()],
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: charts = [], isLoading: chartsLoading } = useAssignableCharts(
    activeCompany ?? "",
    vehicleId,
    memo?.id,
  );

  // New memos start with the next free bill no.
  useEffect(() => {
    if (isEditing || !activeCompany) return;
    let cancelled = false;
    cashMemoFormDefaults(activeCompany)
      .then((defaults) => {
        if (!cancelled) setNextBillNo(defaults.nextBillNo);
      })
      .catch((loadError) => {
        console.error("Failed to load the next bill no", loadError);
        if (cancelled) return;
        notifyError(
          "Couldn’t load the next memo number. Type it in, or reload the page.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [activeCompany, isEditing]);

  useEffect(() => {
    if (nextBillNo !== null && !billTouched) {
      setBillNo(formatSequence(nextBillNo));
    }
  }, [nextBillNo, billTouched]);

  // Ask before leaving with unsaved changes (the auto bill no doesn't count).
  useLeaveGuard(
    useDirty({
      billNo: billTouched ? billNo : null,
      date,
      vehicleId,
      clientId,
      rows: rows.map((r) => [r.chartId, r.tripId]),
    }),
  );

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const chartById = useMemo(
    () => new Map(charts.map((c) => [c.id, c])),
    [charts],
  );

  function patchRow(id: string, patch: Partial<MemoRow>) {
    setRows((current) =>
      current.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  }

  /** Everything wrong with the form right now, by field. */
  function findProblems(): Problems {
    const found: Problems = {};
    const serial = Number(billNo);
    if (!Number.isInteger(serial) || serial < 1 || serial > 9999) {
      found.billNo = "Enter a number from 0001 to 9999.";
    }
    if (!date) found.date = "Enter the date.";
    if (!vehicleId) found.vehicle = "Select the vehicle.";
    if (!clientId) found.client = "Select the client.";
    // Without a vehicle or its charts there are no rows on screen to mark.
    if (!vehicleId) return found;
    if (rows.length === 0) {
      found.form = "Add at least one trip.";
    } else if (!chartsLoading && charts.length === 0) {
      found.form = "This vehicle has no trips left to bill.";
    } else {
      for (const row of rows) {
        if (!row.chartId)
          found[`${row.id}.chart`] = "Select the running chart.";
        else if (!row.tripId) found[`${row.id}.trip`] = "Select the trip.";
      }
    }
    return found;
  }
  const { count, problem, check } = useProblems(findProblems());

  async function save() {
    if (!activeCompany) return;
    setError("");
    if (!check() || hasUnreadableDate()) return;
    const input = {
      billNo: Number(billNo),
      date,
      vehicleId,
      clientId,
      tripIds: rows.map((r) => r.tripId),
    };
    try {
      setSaving(true);
      setError("");
      const saved = memo
        ? await updateCashMemo(activeCompany, memo.id, input)
        : await createCashMemo(activeCompany, input);
      leavePage(router, `/cash-memos/${saved.id}`);
      notifySuccess(
        `Cash memo ${memo ? "saved" : "created"} · ${formatSequence(input.billNo)}`,
      );
    } catch (saveError) {
      console.error("Failed to save cash memo", saveError);
      setError(
        saveError instanceof ApiError
          ? saveError.message
          : "Failed to save the cash memo.",
      );
      setSaving(false);
    }
  }

  const backHref = memo ? `/cash-memos/${memo.id}` : "/finances/cash-memos";
  const pickedTripIds = new Set(rows.map((r) => r.tripId).filter(Boolean));

  return (
    <div className="page">
      <PageHeader
        back={{
          href: backHref,
          label: memo
            ? `Cash memo ${formatSequence(memo.billNo)}`
            : "Cash memos",
        }}
        eyebrow="Documents · Cash memo"
        lead={isEditing ? "Edit" : "New"}
        title="cash memo."
        description={billNo ? `Memo no ${billNo}` : "Not numbered yet"}
      />

      {/* 01 / Memo */}
      <section className="grid gap-4 px-4 py-5 sm:grid-cols-2 lg:grid-cols-4 md:px-6">
        <div className="sm:col-span-2 lg:col-span-4">
          <SectionLabel>01 / Cash memo</SectionLabel>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="cm-bill">Memo no</Label>
          <CheckedField message={problem("billNo")}>
            <Input
              id="cm-bill"
              inputMode="numeric"
              maxLength={4}
              className="font-mono"
              value={billNo}
              onChange={(e) => {
                setBillTouched(true);
                setBillNo(e.target.value.replace(/\D/g, ""));
              }}
              onBlur={() => {
                if (billNo && Number(billNo) > 0) {
                  setBillNo(formatSequence(Number(billNo)));
                }
              }}
            />
          </CheckedField>
          {nextBillNo !== null && Number(billNo) !== nextBillNo ? (
            <p className="text-xs text-muted-foreground">
              Next free memo no is{" "}
              <span className="font-mono">{formatSequence(nextBillNo)}</span>.
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <Label>Date</Label>
          <CalendarPopover
            value={parseDateInput(date)}
            onChange={(next) => {
              if (next) setDate(toDateInput(next));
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
                const nextId = picked?.id ?? "";
                if (nextId === vehicleId) return;
                setVehicleId(nextId);
                // Trips belong to the vehicle's running charts: start over.
                setRows([newRow()]);
              }}
            />
          </CheckedField>
        </div>
        <div className="flex flex-col gap-2">
          <Label>Client</Label>
          <Select value={clientId} onValueChange={setClientId}>
            <CheckedField message={problem("client")}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select client" />
              </SelectTrigger>
            </CheckedField>
            <SelectContent>
              {clients.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </section>

      {/* 02 / Trips */}
      <section className="flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
          <SectionLabel>02 / Trips</SectionLabel>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!vehicleId}
            onClick={() => setRows((current) => [...current, newRow()])}
          >
            <Plus />
            Add trip
          </Button>
        </div>
        {!vehicleId ? (
          <p className="border-t px-4 py-4 text-sm text-muted-foreground md:px-6">
            Select the vehicle to pick trips from its running charts.
          </p>
        ) : !chartsLoading && charts.length === 0 ? (
          <p className="border-t px-4 py-4 text-sm text-muted-foreground md:px-6">
            This vehicle has no running charts with trips left to bill.
          </p>
        ) : (
          <div className="overflow-auto border-t">
            <table className="w-full min-w-max text-sm">
              <thead className="bg-surface-muted">
                <tr>
                  <th className={TH}>Running chart no</th>
                  <th className={TH}>Trip</th>
                  <th className={`${TH} border-l`}>Date</th>
                  <th className={TH}>Company</th>
                  <th className={TH}>Start → End</th>
                  <th className={`${TH} text-right`}>Weight (t)</th>
                  <th className={TH}>Bill no</th>
                  <th className={TH}>CRN no</th>
                  <th className="w-12 border-b pr-4 md:pr-6" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const chart = chartById.get(row.chartId);
                  const trip = chart?.trips.find((t) => t.id === row.tripId);
                  const tripOptions =
                    chart?.trips.filter(
                      (t) => t.id === row.tripId || !pickedTripIds.has(t.id),
                    ) ?? [];
                  return (
                    <tr key={row.id} className="border-b align-top">
                      <td className={TD}>
                        <Select
                          value={row.chartId}
                          onValueChange={(chartId) =>
                            patchRow(row.id, { chartId, tripId: "" })
                          }
                        >
                          <CheckedField message={problem(`${row.id}.chart`)}>
                            <SelectTrigger
                              className="w-48"
                              aria-label="Running chart no"
                            >
                              <SelectValue placeholder="Select running chart" />
                            </SelectTrigger>
                          </CheckedField>
                          <SelectContent>
                            {charts.map((c) => (
                              <SelectItem key={c.id} value={c.id}>
                                <span className="font-mono">
                                  {formatSequence(c.serialNo)}
                                </span>
                                <span className="text-muted-foreground">
                                  {" "}
                                  · {CHART_STATUS_LABEL[c.status]}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className={TD}>
                        <Select
                          value={row.tripId}
                          disabled={!chart}
                          onValueChange={(tripId) =>
                            patchRow(row.id, { tripId })
                          }
                        >
                          <CheckedField message={problem(`${row.id}.trip`)}>
                            <SelectTrigger className="w-56" aria-label="Trip">
                              <SelectValue placeholder="Select trip" />
                            </SelectTrigger>
                          </CheckedField>
                          <SelectContent>
                            {tripOptions.map((t) => (
                              <SelectItem key={t.id} value={t.id}>
                                Trip {t.tripNo}
                                <span className="text-muted-foreground">
                                  {" "}
                                  · {t.start} → {t.end}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td
                        className={`${TD} border-l bg-surface-muted/50 pt-4 font-mono text-xs tabular-nums`}
                      >
                        {trip ? formatDate(trip.date) : "–"}
                      </td>
                      <td className={`${TD} bg-surface-muted/50 pt-4`}>
                        {trip?.company || "–"}
                      </td>
                      <td className={`${TD} bg-surface-muted/50 pt-4`}>
                        {trip ? `${trip.start} → ${trip.end}` : "–"}
                      </td>
                      <td
                        className={`${TD} bg-surface-muted/50 pt-4 text-right font-mono tabular-nums`}
                      >
                        {trip?.weightTons != null
                          ? formatNumber(trip.weightTons, 3)
                          : "–"}
                      </td>
                      <td
                        className={`${TD} bg-surface-muted/50 pt-4 font-mono`}
                      >
                        {trip?.billNo || "–"}
                      </td>
                      <td
                        className={`${TD} bg-surface-muted/50 pt-4 font-mono`}
                      >
                        {trip?.crnNo || "–"}
                      </td>
                      <td className="py-2 pr-4 md:pr-6">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Remove row"
                          className="text-muted-foreground hover:bg-danger-soft hover:text-destructive"
                          disabled={rows.length === 1}
                          onClick={() =>
                            setRows((current) =>
                              current.filter((r) => r.id !== row.id),
                            )
                          }
                        >
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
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
            {pickedTripIds.size} {pickedTripIds.size === 1 ? "trip" : "trips"}
            {vehicle ? ` · ${vehicle.name}` : ""}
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
          <Button type="button" disabled={saving} onClick={() => void save()}>
            {saving
              ? "Saving…"
              : isEditing
                ? "Save changes"
                : "Create cash memo"}
          </Button>
        </div>
      </div>
    </div>
  );
}
