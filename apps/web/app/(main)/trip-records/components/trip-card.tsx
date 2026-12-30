"use client";

import { isDriverRole } from "@stuttgart/shared/constants/client-account";
import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import type { TripRecordKind } from "@stuttgart/shared/running-charts/status";
import { tripDistance } from "@stuttgart/shared/running-charts/totals";
import { useId } from "react";
import CalendarPopover from "@/components/shared/calendar-popover";
import { CheckedField } from "@/components/shared/checked-field";
import { OptionalMark } from "@/components/shared/optional-mark";
import { RowActions } from "@/components/shared/row-actions";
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
import { useClients } from "@/lib/data/clients";
import { useEmployees } from "@/lib/data/employees";
import { cn } from "@/lib/utils";
import { useLookupStore } from "@/stores/use-lookup-store";
import { VehiclePicker } from "../../clients/[id]/components/vehicle-picker";
import { ClientPicker } from "../../clients/components/client-picker";
import { NoDrivers } from "../../employees/components/no-drivers";
import {
  formatNumber,
  parseDateInput,
  toDateInput,
} from "../../running-charts/components/chart-format";
import type { TripRow } from "./trip-rows";

const NONE = "__none";

type Props = {
  trip: TripRow;
  /** Its place in the record, from 1. */
  number: number;
  /** A trip series' trips name their own vehicle and driver. */
  kind: TripRecordKind;
  problem: (key: string) => string | undefined;
  onChange: (patch: Partial<TripRow>) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  removeDisabled: boolean;
};

/** One trip as a card on two or three lines, so nothing scrolls sideways. */
export function TripCard({
  trip,
  number,
  kind,
  problem,
  onChange,
  onDuplicate,
  onRemove,
  removeDisabled,
}: Props) {
  const { activeCompany } = useAuth();
  const { data: clients } = useClients(activeCompany ?? "");
  const series = kind === "series";
  const wrong = (field: string) => problem(`${trip.id}.${field}`);
  const lockedReason =
    trip.cashMemoBillNo === null
      ? undefined
      : `On cash memo ${formatSequence(trip.cashMemoBillNo)}; remove it from the memo first`;
  const metersOptional = series ? <OptionalMark /> : null;
  const km =
    trip.startMeter && trip.endMeter
      ? tripDistance({
          startMeter: Number(trip.startMeter),
          endMeter: Number(trip.endMeter),
        })
      : null;

  return (
    <li className="flex flex-col gap-4 border-t px-4 py-4 md:px-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium">
          Trip <span className="font-mono tabular-nums">{number}</span>
          {trip.cashMemoBillNo !== null ? (
            <span className="ml-2 font-normal text-muted-foreground">
              On cash memo{" "}
              <span className="font-mono">
                {formatSequence(trip.cashMemoBillNo)}
              </span>
            </span>
          ) : null}
        </h3>
        <RowActions
          label={`trip ${number}`}
          onDuplicate={onDuplicate}
          onRemove={onRemove}
          removeDisabled={removeDisabled}
          lockedReason={lockedReason}
        />
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-12">
        <TripField label="Date" className="col-span-2 lg:col-span-3">
          {(id) => (
            <CalendarPopover
              id={id}
              value={parseDateInput(trip.date)}
              onChange={(date) => {
                if (date)
                  onChange({ date: toDateInput(date), dateTouched: true });
              }}
            />
          )}
        </TripField>
        {series ? (
          <>
            <VehicleField
              trip={trip}
              message={wrong("vehicle")}
              onChange={onChange}
            />
            <DriverField
              trip={trip}
              // Said once, not on every trip.
              hint={number === 1}
              onChange={onChange}
            />
          </>
        ) : null}
        <div className="col-span-2 flex flex-col gap-2 lg:col-span-3">
          <Label asChild>
            <span>Company {series ? null : <OptionalMark />}</span>
          </Label>
          <CheckedField message={wrong("company")}>
            <ClientPicker
              aria-label="Company"
              value={trip.clientId}
              text={trip.company}
              clients={clients}
              clearable={!series}
              onChange={(client) =>
                onChange({ clientId: client.id, company: client.name })
              }
            />
          </CheckedField>
        </div>
        <TripField label="Start" className="lg:col-span-3">
          {(id) => (
            <CheckedField message={wrong("start")}>
              <Input
                id={id}
                value={trip.start}
                placeholder="From"
                onChange={(e) => onChange({ start: e.target.value })}
              />
            </CheckedField>
          )}
        </TripField>
        <TripField label="End" className="lg:col-span-3">
          {(id) => (
            <CheckedField message={wrong("end")}>
              <Input
                id={id}
                value={trip.end}
                placeholder="To"
                onChange={(e) => onChange({ end: e.target.value })}
              />
            </CheckedField>
          )}
        </TripField>
        <TripField
          label="Weight (t)"
          mark={<OptionalMark />}
          className="lg:col-span-2"
        >
          {(id) => (
            <CheckedField message={wrong("weightTons")}>
              <Input
                id={id}
                type="number"
                step="0.001"
                min="0"
                className="text-right font-mono"
                value={trip.weightTons}
                onChange={(e) => onChange({ weightTons: e.target.value })}
              />
            </CheckedField>
          )}
        </TripField>
        <TripField
          label="Bill no"
          mark={<OptionalMark />}
          className="lg:col-span-2"
        >
          {(id) => (
            <Input
              id={id}
              className="font-mono"
              value={trip.billNo}
              onChange={(e) => onChange({ billNo: e.target.value })}
            />
          )}
        </TripField>
        <TripField
          label="CRN no"
          mark={<OptionalMark />}
          className="lg:col-span-2"
        >
          {(id) => (
            <Input
              id={id}
              className="font-mono"
              value={trip.crnNo}
              onChange={(e) => onChange({ crnNo: e.target.value })}
            />
          )}
        </TripField>
        <TripField
          label="Start meter"
          mark={metersOptional}
          className={series ? "lg:col-span-3" : "lg:col-span-2"}
        >
          {(id) => (
            <CheckedField message={wrong("startMeter")}>
              <Input
                id={id}
                type="number"
                step="1"
                min="0"
                className="text-right font-mono"
                value={trip.startMeter}
                onChange={(e) => onChange({ startMeter: e.target.value })}
              />
            </CheckedField>
          )}
        </TripField>
        <TripField
          label="End meter"
          mark={metersOptional}
          className={series ? "lg:col-span-3" : "lg:col-span-2"}
        >
          {(id) => (
            <CheckedField message={wrong("endMeter")}>
              <Input
                id={id}
                type="number"
                step="1"
                min="0"
                className="text-right font-mono"
                value={trip.endMeter}
                onChange={(e) => onChange({ endMeter: e.target.value })}
              />
            </CheckedField>
          )}
        </TripField>
        <div className="flex flex-col gap-2 lg:col-span-2">
          <span className="text-sm leading-none font-medium">Distance</span>
          <span className="flex h-9 items-center font-mono text-sm tabular-nums text-muted-foreground">
            {km === null ? "–" : `${formatNumber(km, 0)} km`}
          </span>
        </div>
      </div>
    </li>
  );
}

function VehicleField({
  trip,
  message,
  onChange,
}: {
  trip: TripRow;
  message?: string;
  onChange: Props["onChange"];
}) {
  const vehicles = useLookupStore((s) => s.vehicles).filter(
    (v) => v.entityStatus,
  );
  const locked = trip.cashMemoBillNo !== null;
  return (
    <div className="flex flex-col gap-2 lg:col-span-3">
      <Label asChild>
        <span>Vehicle</span>
      </Label>
      <CheckedField message={message}>
        <VehiclePicker
          value={
            vehicles.find((v) => v.id === trip.vehicleId)?.name ??
            trip.vehicleName
          }
          vehicles={vehicles}
          // A memo is for one vehicle, so a trip on one keeps its vehicle.
          disabled={locked}
          onChange={(name) => {
            const picked = useLookupStore
              .getState()
              .vehicles.find((v) => v.name === name);
            onChange({
              vehicleId: picked?.id ?? "",
              vehicleName: picked?.name ?? "",
            });
          }}
        />
      </CheckedField>
    </div>
  );
}

function DriverField({
  trip,
  hint,
  onChange,
}: {
  trip: TripRow;
  /** Say so when there are no drivers to pick. */
  hint: boolean;
  onChange: Props["onChange"];
}) {
  const { activeCompany } = useAuth();
  const { data: employees } = useEmployees(activeCompany ?? "");
  // Drivers, plus whoever the saved trip names in case that changed since.
  const drivers = (employees ?? [])
    .filter((e) => isDriverRole(e.role) || e.id === trip.driverId)
    .map((e) => ({ id: e.id, name: e.name }));
  if (trip.driverId && !drivers.some((d) => d.id === trip.driverId)) {
    drivers.push({ id: trip.driverId, name: trip.driverName });
  }
  return (
    <TripField label="Driver" mark={<OptionalMark />} className="lg:col-span-3">
      {(id) => (
        <>
          <Select
            value={trip.driverId || NONE}
            onValueChange={(id) => {
              const driver = drivers.find((d) => d.id === id);
              onChange({
                driverId: driver?.id ?? "",
                driverName: driver?.name ?? "",
              });
            }}
          >
            <SelectTrigger className="w-full" id={id}>
              <SelectValue placeholder="None" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>None</SelectItem>
              {drivers.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hint && employees && drivers.length === 0 ? <NoDrivers /> : null}
        </>
      )}
    </TripField>
  );
}

/** Label above a control; the render function gets the id that ties them together. */
function TripField({
  label,
  mark,
  className,
  children,
}: {
  label: string;
  mark?: React.ReactNode;
  className?: string;
  children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label htmlFor={id}>
        {label} {mark}
      </Label>
      {children(id)}
    </div>
  );
}
