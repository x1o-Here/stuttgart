"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import CalendarPopover, {
  hasUnreadableDate,
} from "@/components/shared/calendar-popover";
import { CheckedField, ProblemCount } from "@/components/shared/checked-field";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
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
  useAssignableTrips,
} from "@/lib/data/cash-memos";
import { useClients } from "@/lib/data/clients";
import { notifyError, notifySuccess } from "@/lib/helpers/notify";
import {
  guardedNavigate,
  leavePage,
  useLeaveGuard,
} from "@/stores/use-leave-guard";
import { useLookupStore } from "@/stores/use-lookup-store";
import { VehiclePicker } from "../../clients/[id]/components/vehicle-picker";
import {
  parseDateInput,
  toDateInput,
  todayValue,
} from "../../running-charts/components/chart-format";
import { NoTripsLeft } from "./no-trips-left";
import { TripChecklist } from "./trip-checklist";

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
  /** The ticked trips. */
  const [tripIds, setTripIds] = useState(
    () => new Set(memo?.trips.map((t) => t.id)),
  );
  /** Picked while trips are ticked: waits for a yes, as it clears them. */
  const [nextVehicle, setNextVehicle] = useState({
    id: "",
    name: "",
    trips: 0,
  });
  const [askVehicle, setAskVehicle] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: records, error: recordsError } = useAssignableTrips(
    activeCompany ?? "",
    vehicleId,
    memo?.id,
  );
  // A ticked trip can leave the list while this is open: someone else billed
  // or deleted it. Only what's on screen is saved.
  const picked = (records ?? [])
    .flatMap((r) => r.trips)
    .filter((t) => tripIds.has(t.id));
  const gone = records ? tripIds.size - picked.length : 0;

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
      tripIds: [...tripIds].sort(),
    }),
  );

  const vehicle = vehicles.find((v) => v.id === vehicleId);

  /** The ticked trips are the old vehicle's, so they go. */
  function changeVehicle(id: string) {
    setVehicleId(id);
    setTripIds(new Set());
  }

  function tick(ids: string[], on: boolean) {
    setTripIds((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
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
    if (!vehicleId) return found;
    if (!records) {
      found.form = recordsError
        ? "This vehicle’s trips didn’t load. Try again."
        : "This vehicle’s trips are still loading.";
    } else if (records.length === 0) {
      found.form = "This vehicle has no trips left to bill.";
    } else if (picked.length === 0) {
      found.form = "Tick at least one trip.";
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
      tripIds: picked.map((t) => t.id),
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
                if (tripIds.size === 0) return changeVehicle(nextId);
                setNextVehicle({ id: nextId, name, trips: tripIds.size });
                setAskVehicle(true);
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

      <ConfirmationDialog
        open={askVehicle}
        onOpenChange={setAskVehicle}
        onConfirm={() => changeVehicle(nextVehicle.id)}
        eyebrow="Cash memo · Vehicle"
        lead="Change to"
        title={`${nextVehicle.name}?`}
        description={`Changing the vehicle removes ${nextVehicle.trips === 1 ? "the trip" : `the ${nextVehicle.trips} trips`} you ticked.`}
        confirmLabel="Change vehicle"
        cancelLabel={`Keep ${vehicle?.name ?? "it"}`}
      />

      {/* 02 / Trips */}
      <section className="flex flex-col">
        <div className="flex flex-col gap-1 px-4 py-4 md:px-6">
          <SectionLabel>02 / Trips</SectionLabel>
          {records && records.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              Tick the trips this memo covers. Only trips not yet billed are
              listed.
            </p>
          ) : null}
          {gone > 0 ? (
            <p role="alert" className="text-sm text-destructive">
              {gone === 1
                ? "A trip you ticked was billed or deleted by someone else, so it’s left out."
                : `${gone} trips you ticked were billed or deleted by someone else, so they’re left out.`}
            </p>
          ) : null}
        </div>
        {!vehicleId ? (
          <p className="border-t px-4 py-4 text-sm text-muted-foreground md:px-6">
            Select the vehicle to pick from its trips.
          </p>
        ) : records ? (
          records.length === 0 ? (
            <NoTripsLeft vehicleId={vehicleId} />
          ) : (
            <TripChecklist records={records} ticked={tripIds} onTick={tick} />
          )
        ) : recordsError ? (
          <LoadError what="this vehicle’s trips" className="border-t" />
        ) : (
          <div className="border-t p-4">
            <LoadingState message="Loading trips..." variant="compact" />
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
            {picked.length} {picked.length === 1 ? "trip" : "trips"}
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
