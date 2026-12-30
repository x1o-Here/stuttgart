"use client";

import { SectionLabel } from "@/components/shared/ruled-dialog";
import { TripCard } from "../../../trip-records/components/trip-card";
import {
  duplicateRow,
  duplicateTrip,
  newTrip,
  patchRow,
  removeRow,
} from "../../../trip-records/components/trip-rows";
import type { StepProps } from "../use-chart-form";
import { AddRowButton } from "./row-parts";

export function TripsStep({ form, problem }: StepProps) {
  const add = () =>
    form.setTrips((rows) => [
      ...rows,
      newTrip(form.startDate, rows[rows.length - 1]),
    ]);
  return (
    <section className="flex flex-col">
      <div className="px-4 py-4 md:px-6">
        <SectionLabel>Trips</SectionLabel>
      </div>
      <ol className="flex flex-col">
        {form.trips.map((trip, i) => (
          <TripCard
            key={trip.id}
            trip={trip}
            number={i + 1}
            kind="chart"
            problem={problem}
            onChange={(patch) => patchRow(form.setTrips, trip.id, patch)}
            onDuplicate={() =>
              duplicateRow(form.setTrips, trip.id, duplicateTrip)
            }
            onRemove={() => removeRow(form.setTrips, trip.id)}
            removeDisabled={form.trips.length === 1}
          />
        ))}
      </ol>
      <div className="border-t px-4 py-3 md:px-6">
        <AddRowButton label="Add trip" onClick={add} />
      </div>
    </section>
  );
}
