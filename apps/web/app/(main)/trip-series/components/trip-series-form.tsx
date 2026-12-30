"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CalendarPopover, {
  hasUnreadableDate,
} from "@/components/shared/calendar-popover";
import { CheckedField, ProblemCount } from "@/components/shared/checked-field";
import { PageHeader } from "@/components/shared/page-header";
import { SectionLabel } from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/auth-context";
import { useDirty } from "@/hooks/use-dirty";
import { useOrigin } from "@/hooks/use-origin";
import { type Problems, useProblems } from "@/hooks/use-problems";
import { ApiError } from "@/lib/api-client";
import {
  type SeriesDraft,
  saveTripRecordDraft,
} from "@/lib/data/trip-record-drafts";
import {
  createTripSeries,
  type TripSeriesDto,
  type TripSeriesInput,
  tripSeriesFormDefaults,
  updateTripSeries,
} from "@/lib/data/trip-series";
import { notifyError, notifySuccess } from "@/lib/helpers/notify";
import {
  guardedNavigate,
  leavePage,
  useLeaveGuard,
} from "@/stores/use-leave-guard";
import { useLookupStore } from "@/stores/use-lookup-store";
import {
  parseDateInput,
  toDateInput,
  todayValue,
} from "../../running-charts/components/chart-format";
import { AddRowButton } from "../../running-charts/components/steps/row-parts";
import { TripCard } from "../../trip-records/components/trip-card";
import {
  draftTrip,
  duplicateRow,
  duplicateTrip,
  followDate,
  newTrip,
  optionalNumber,
  patchRow,
  removeRow,
  savedTrip,
  type TripRow,
  tripInput,
  tripProblems,
} from "../../trip-records/components/trip-rows";

type Props = {
  /** When set, the form edits this series. */
  series?: TripSeriesDto;
  /** Preselects the first trip's vehicle (from the vehicle page). */
  initialVehicleId?: string;
  /** Starts a new series from this draft; saving goes back to it. */
  draft?: { id: string; version: number; data: SeriesDraft };
};

/** Trips without a running chart: a number, a date and the trips. */
export default function TripSeriesForm({
  series,
  initialVehicleId,
  draft: latestDraft,
}: Props) {
  const router = useRouter();
  const origin = useOrigin();
  const { activeCompany } = useAuth();
  const isEditing = !!series;
  // As opened: a later version loaded in the background isn't what's on screen.
  const [draft] = useState(latestDraft);
  const vehicle = useLookupStore((s) => s.vehicles).find(
    (v) => v.id === initialVehicleId,
  );

  const [serialNo, setSerialNo] = useState(() =>
    series ? formatSequence(series.serialNo) : (draft?.data.serialNo ?? ""),
  );
  const [serialTouched, setSerialTouched] = useState(
    isEditing || !!draft?.data.serialNo,
  );
  const [nextSerial, setNextSerial] = useState<number | null>(null);
  const [date, setDate] = useState(() =>
    series ? toDateInput(series.date) : draft?.data.date || todayValue(),
  );
  const [trips, setTrips] = useState<TripRow[]>(() =>
    series
      ? series.trips.map(savedTrip)
      : draft?.data.trips.length
        ? draft.data.trips.map(draftTrip)
        : [
            newTrip(
              todayValue(),
              undefined,
              initialVehicleId
                ? { id: initialVehicleId, name: vehicle?.name ?? "" }
                : undefined,
            ),
          ],
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isEditing || !activeCompany) return;
    let cancelled = false;
    tripSeriesFormDefaults(activeCompany)
      .then((defaults) => {
        if (!cancelled) setNextSerial(defaults.nextSerialNo);
      })
      .catch((loadError) => {
        console.error("Failed to load the next serial", loadError);
        if (cancelled) return;
        notifyError(
          "Couldn’t load the next serial number. Type it in, or reload the page.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [activeCompany, isEditing]);

  useEffect(() => {
    if (nextSerial !== null && !serialTouched) {
      setSerialNo(formatSequence(nextSerial));
    }
  }, [nextSerial, serialTouched]);

  // The auto-filled serial only counts once it's typed in.
  const dirty = useDirty({
    serial: serialTouched ? serialNo : null,
    date,
    trips,
  });
  useLeaveGuard(dirty);

  function findProblems(): Problems {
    const found: Problems = {};
    const serial = Number(serialNo);
    if (!Number.isInteger(serial) || serial < 1 || serial > 9999) {
      found.serial = "Enter a number from 0001 to 9999.";
    }
    return Object.assign(found, ...trips.map((t) => tripProblems(t, "series")));
  }
  const { count, problem, check } = useProblems(findProblems());

  async function save() {
    if (!activeCompany) return;
    setError("");
    if (!check() || hasUnreadableDate()) return;
    const input: TripSeriesInput = {
      serialNo: Number(serialNo),
      date,
      trips: trips.map((t) => ({
        ...tripInput(t),
        clientId: t.clientId,
        vehicleId: t.vehicleId,
        driverId: t.driverId || null,
        startMeter: optionalNumber(t.startMeter),
        endMeter: optionalNumber(t.endMeter),
      })),
    };
    try {
      setSaving(true);
      const saved = series
        ? await updateTripSeries(activeCompany, series.id, input)
        : await createTripSeries(activeCompany, input, draft);
      leavePage(router, `/trip-series/${saved.id}`);
      notifySuccess(
        `Trip series ${series ? "saved" : "created"} · ${formatSequence(Number(serialNo))}`,
      );
    } catch (saveError) {
      console.error("Failed to save trip series", saveError);
      setError(
        saveError instanceof ApiError
          ? saveError.message
          : "Failed to save the trip series.",
      );
      setSaving(false);
    }
  }

  /** Keeps the form as it is, unchecked, to finish later. */
  async function saveDraft() {
    if (!activeCompany || hasUnreadableDate()) return;
    try {
      setSaving(true);
      setError("");
      const data = { serialNo: serialTouched ? serialNo : "", date, trips };
      await saveTripRecordDraft(activeCompany, { kind: "series", data }, draft);
      leavePage(router, back.href);
      notifySuccess("Draft saved · It’s in Trip records");
    } catch (saveError) {
      console.error("Failed to save the draft", saveError);
      setError(
        saveError instanceof ApiError
          ? saveError.message
          : "Failed to save the draft.",
      );
      setSaving(false);
    }
  }

  const back = series
    ? {
        href: `/trip-series/${series.id}`,
        label: `Trip series ${formatSequence(series.serialNo)}`,
      }
    : origin;

  return (
    <div className="page">
      <PageHeader
        back={back}
        eyebrow="Trip record · Trip series"
        lead={isEditing ? "Edit" : draft ? "Draft" : "New"}
        title="trip series."
        description={serialNo ? `Serial ${serialNo}` : "Not numbered yet"}
      />

      <section className="grid gap-4 px-4 py-5 sm:grid-cols-2 md:px-6 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-4">
          <SectionLabel>01 / Details</SectionLabel>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ts-serial">Serial no</Label>
          <CheckedField message={problem("serial")}>
            <Input
              id="ts-serial"
              inputMode="numeric"
              maxLength={4}
              className="font-mono"
              value={serialNo}
              onChange={(e) => {
                setSerialTouched(true);
                setSerialNo(e.target.value.replace(/\D/g, ""));
              }}
              onBlur={() => {
                if (Number(serialNo) > 0) {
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
          <Label htmlFor="ts-date">Date</Label>
          <CalendarPopover
            id="ts-date"
            value={parseDateInput(date)}
            onChange={(next) => {
              if (!next) return;
              const value = toDateInput(next);
              setDate(value);
              setTrips(followDate(value));
            }}
          />
        </div>
      </section>

      <section className="flex flex-col">
        <div className="px-4 py-4 md:px-6">
          <SectionLabel>02 / Trips</SectionLabel>
        </div>
        <ol className="flex flex-col">
          {trips.map((trip, i) => (
            <TripCard
              key={trip.id}
              trip={trip}
              number={i + 1}
              kind="series"
              problem={problem}
              onChange={(patch) => patchRow(setTrips, trip.id, patch)}
              onDuplicate={() => duplicateRow(setTrips, trip.id, duplicateTrip)}
              onRemove={() => removeRow(setTrips, trip.id)}
              removeDisabled={trips.length === 1}
            />
          ))}
        </ol>
        <div className="border-t px-4 py-3 md:px-6">
          <AddRowButton
            label="Add trip"
            onClick={() =>
              setTrips((rows) => [
                ...rows,
                newTrip(date, rows[rows.length - 1]),
              ])
            }
          />
        </div>
      </section>

      <div className="sticky bottom-4 z-10 mt-auto flex flex-col gap-3 px-4 py-3 shadow-card sm:flex-row sm:items-center sm:justify-between md:px-6">
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : count > 0 ? (
          <ProblemCount count={count} />
        ) : (
          <p className="font-mono text-xs tabular-nums text-muted-foreground">
            {trips.length} {trips.length === 1 ? "trip" : "trips"}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="ghost"
            // Phones have no room for it; the link at the top does the same.
            className="max-sm:hidden"
            disabled={saving}
            onClick={() => guardedNavigate(() => leavePage(router, back.href))}
          >
            Cancel
          </Button>
          {isEditing ? null : (
            <Button
              type="button"
              variant="outline"
              disabled={saving || !dirty}
              onClick={() => void saveDraft()}
            >
              Save draft
            </Button>
          )}
          <Button type="button" disabled={saving} onClick={() => void save()}>
            {saving
              ? "Saving…"
              : isEditing
                ? "Save changes"
                : "Create trip series"}
          </Button>
        </div>
      </div>
    </div>
  );
}
