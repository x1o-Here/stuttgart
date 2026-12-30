"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import CalendarPopover from "@/components/shared/calendar-popover";
import { CheckedField } from "@/components/shared/checked-field";
import { OptionalMark } from "@/components/shared/optional-mark";
import { SectionLabel } from "@/components/shared/ruled-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLookupStore } from "@/stores/use-lookup-store";
import { VehiclePicker } from "../../../clients/[id]/components/vehicle-picker";
import { NoDrivers } from "../../../employees/components/no-drivers";
import { parseDateInput, toDateInput } from "../chart-format";
import type { StepProps } from "../use-chart-form";

const NONE = "__none";

export function DetailsStep({ form, problem }: StepProps) {
  const onMemo = form.trips.some((t) => t.cashMemoBillNo !== null);
  return (
    <section className="grid gap-4 px-4 py-5 sm:grid-cols-2 md:px-6 lg:grid-cols-6">
      <div className="sm:col-span-2 lg:col-span-6">
        <SectionLabel>Details</SectionLabel>
      </div>
      <div className="flex flex-col gap-2 lg:col-span-2">
        <Label htmlFor="rc-serial">Serial no</Label>
        <CheckedField message={problem("serial")}>
          <Input
            id="rc-serial"
            inputMode="numeric"
            maxLength={4}
            className="font-mono"
            value={form.serialNo}
            onChange={(e) =>
              form.changeSerial(e.target.value.replace(/\D/g, ""))
            }
            onBlur={() => {
              // Only once it's typed in: the auto-filled one is already padded.
              const padded = formatSequence(Number(form.serialNo));
              if (Number(form.serialNo) > 0 && padded !== form.serialNo) {
                form.changeSerial(padded);
              }
            }}
          />
        </CheckedField>
        {form.nextSerial !== null &&
        Number(form.serialNo) !== form.nextSerial ? (
          <p className="text-xs text-muted-foreground">
            Next free serial is{" "}
            <span className="font-mono">{formatSequence(form.nextSerial)}</span>
            .
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 lg:col-span-2">
        <Label htmlFor="rc-start-date">Start date</Label>
        <CalendarPopover
          id="rc-start-date"
          value={parseDateInput(form.startDate)}
          onChange={(date) => {
            if (date) form.changeStartDate(toDateInput(date));
          }}
        />
      </div>
      <div className="flex flex-col gap-2 lg:col-span-2">
        <Label asChild>
          <span>Vehicle</span>
        </Label>
        <CheckedField message={problem("vehicle")}>
          <VehiclePicker
            value={form.vehicle?.name ?? ""}
            vehicles={form.vehicles}
            disabled={onMemo}
            onChange={(name) => {
              const picked = useLookupStore
                .getState()
                .vehicles.find((v) => v.name === name);
              form.setVehicleId(picked?.id ?? "");
            }}
          />
        </CheckedField>
        {onMemo ? (
          <p className="text-xs text-muted-foreground">
            Can’t change while a trip is on a cash memo.
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 lg:col-span-3">
        <Label htmlFor="rc-driver">Driver</Label>
        <Select value={form.driverId} onValueChange={form.setDriverId}>
          <CheckedField message={problem("driver")}>
            <SelectTrigger id="rc-driver" className="w-full">
              <SelectValue placeholder="Select driver" />
            </SelectTrigger>
          </CheckedField>
          <SelectContent>
            {form.employees.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name}
                <span className="text-muted-foreground"> · {e.role}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {form.noDrivers ? <NoDrivers /> : null}
      </div>
      <div className="flex flex-col gap-2 lg:col-span-3">
        <Label htmlFor="rc-assistant">
          Assistant <OptionalMark />
        </Label>
        <Select
          value={form.assistantId || NONE}
          onValueChange={(v) => form.setAssistantId(v === NONE ? "" : v)}
        >
          <CheckedField message={problem("assistant")}>
            <SelectTrigger id="rc-assistant" className="w-full">
              <SelectValue placeholder="None" />
            </SelectTrigger>
          </CheckedField>
          <SelectContent>
            <SelectItem value={NONE}>None</SelectItem>
            {form.employees
              .filter((e) => e.id !== form.driverId)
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
  );
}
