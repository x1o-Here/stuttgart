"use client";

import { tripRecordLabel } from "@stuttgart/shared/running-charts/status";
import type { AssignableTripRecordDto } from "@stuttgart/shared/schemas/running-charts";
import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDate } from "@/lib/helpers/format-date";
import { cn } from "@/lib/utils";
import {
  formatNumber,
  TD,
  TH,
} from "../../running-charts/components/chart-format";

type Trip = AssignableTripRecordDto["trips"][number];

type Props = {
  records: AssignableTripRecordDto[];
  /** IDs of the ticked trips. */
  ticked: Set<string>;
  onTick: (tripIds: string[], on: boolean) => void;
};

/** A vehicle's trips to tick, under the running chart or series they're from. */
export function TripChecklist({ records, ticked, onTick }: Props) {
  const all = records.flatMap((r) => r.trips);
  return (
    <div className="overflow-auto border-t">
      <table className="w-full min-w-max text-sm">
        <thead className="bg-surface-muted">
          <tr>
            <th className={`${TH} w-10`}>
              <TickAll
                label="All trips"
                trips={all}
                ticked={ticked}
                onTick={onTick}
              />
            </th>
            <th className={TH}>Trip</th>
            <th className={TH}>Date</th>
            <th className={TH}>Company</th>
            <th className={TH}>Start → End</th>
            <th className={`${TH} text-right`}>Weight (t)</th>
            <th className={TH}>Bill no</th>
            <th className={`${TH} pr-4 md:pr-6`}>CRN no</th>
          </tr>
        </thead>
        {records.map((record) => (
          <Group
            key={record.id}
            record={record}
            ticked={ticked}
            onTick={onTick}
          />
        ))}
      </table>
    </div>
  );
}

function Group({
  record,
  ticked,
  onTick,
}: Omit<Props, "records"> & { record: AssignableTripRecordDto }) {
  const id = useId();
  const label = tripRecordLabel(record.kind, record.serialNo);
  const count = record.trips.filter((t) => ticked.has(t.id)).length;
  return (
    <tbody>
      <tr className="border-b bg-surface-muted/50">
        <td className={TD}>
          <TickAll
            id={id}
            label={`All trips of ${label}`}
            trips={record.trips}
            ticked={ticked}
            onTick={onTick}
          />
        </td>
        <th colSpan={7} scope="rowgroup" className="p-0 text-left font-normal">
          <label htmlFor={id} className="flex items-baseline gap-3 px-2 py-2.5">
            <span className="font-medium">{label}</span>
            <span className="text-xs text-muted-foreground">
              {formatDate(record.date)}
            </span>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {count} of {record.trips.length} ticked
            </span>
          </label>
        </th>
      </tr>
      {record.trips.map((trip) => (
        <TripLine
          key={trip.id}
          trip={trip}
          record={label}
          ticked={ticked.has(trip.id)}
          onTick={(on) => onTick([trip.id], on)}
        />
      ))}
    </tbody>
  );
}

/** Clicking anywhere on the line ticks it: every cell is the box's label. */
function TripLine({
  trip,
  record,
  ticked,
  onTick,
}: {
  trip: Trip;
  record: string;
  ticked: boolean;
  onTick: (on: boolean) => void;
}) {
  const id = useId();
  const cells: [key: string, value: string, className?: string][] = [
    ["trip", String(trip.tripNo), "font-mono"],
    ["date", formatDate(trip.date), "font-mono text-xs tabular-nums"],
    ["company", trip.company || "–"],
    ["route", `${trip.start} → ${trip.end}`],
    [
      "weight",
      trip.weightTons === null ? "–" : formatNumber(trip.weightTons, 3),
      "text-right font-mono tabular-nums",
    ],
    ["bill", trip.billNo || "–", "font-mono"],
    ["crn", trip.crnNo || "–", "pr-4 font-mono md:pr-6"],
  ];
  return (
    <tr
      className={cn(
        "border-b hover:bg-surface-muted",
        ticked && "bg-surface-muted/50",
      )}
    >
      <td className={TD}>
        <Checkbox
          id={id}
          className="block"
          aria-label={`Trip ${trip.tripNo} of ${record}, ${trip.start} to ${trip.end}`}
          checked={ticked}
          onCheckedChange={(on) => onTick(on === true)}
        />
      </td>
      {cells.map(([key, value, className]) => (
        <td key={key} className="p-0">
          <label htmlFor={id} className={cn("block px-2 py-2.5", className)}>
            {value}
          </label>
        </td>
      ))}
    </tr>
  );
}

function TickAll({
  id,
  label,
  trips,
  ticked,
  onTick,
}: Omit<Props, "records"> & { id?: string; label: string; trips: Trip[] }) {
  const count = trips.filter((t) => ticked.has(t.id)).length;
  const all = count > 0 && count === trips.length;
  return (
    <Checkbox
      id={id}
      className="block"
      aria-label={label}
      checked={all || (count > 0 && "indeterminate")}
      onCheckedChange={() =>
        onTick(
          trips.map((t) => t.id),
          !all,
        )
      }
    />
  );
}
