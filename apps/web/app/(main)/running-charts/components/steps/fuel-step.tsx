"use client";

import { AccountSelect } from "@/components/shared/account-select";
import { CheckedField } from "@/components/shared/checked-field";
import { OptionalMark } from "@/components/shared/optional-mark";
import { RowActions } from "@/components/shared/row-actions";
import { SectionLabel } from "@/components/shared/ruled-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  duplicateRow,
  patchRow,
  removeRow,
} from "../../../trip-records/components/trip-rows";
import { formatNumber, TD, TH } from "../chart-format";
import {
  duplicateFuel,
  type FuelRow,
  newFuel,
  type StepProps,
} from "../use-chart-form";
import { AccountLine, useAccountColumn } from "./account-line";
import { AddRowButton, EmptyRow, RowDate } from "./row-parts";

export function FuelStep({ form, problem }: StepProps) {
  // Fuel is paid into the Fuel account, so it can't be paid from it too.
  const fuelFromAccounts = form.otherAccounts.filter(
    (a) => a.id !== form.fuelAccount.id,
  );
  const column = useAccountColumn(
    form.fuel.map((f) => f.fromAccountId),
    form.pettyCashId,
  );
  return (
    <section className="flex flex-col">
      <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
        <SectionLabel>Fuel</SectionLabel>
        <AddRowButton
          label="Add fuel"
          onClick={() =>
            form.setFuel((rows) => [...rows, newFuel(form.startDate)])
          }
        />
      </div>
      <AccountLine
        from={form.pettyCashName}
        to={form.fuelAccount.name}
        side="from"
        rows="fuel rows"
        column={column}
        onReset={() =>
          form.setFuel((rows) => rows.map((f) => ({ ...f, fromAccountId: "" })))
        }
      />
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
              {column.open ? (
                <th className={`${TH} border-l`}>
                  From Account → {form.fuelAccount.name}
                </th>
              ) : null}
              <th className="w-20 border-b pr-4 md:pr-6" />
            </tr>
          </thead>
          <tbody>
            {form.fuel.length === 0 ? (
              <EmptyRow columns={column.open ? 6 : 5}>
                No fuel recorded.
              </EmptyRow>
            ) : null}
            {form.fuel.map((f, i) => {
              const set = (patch: Partial<FuelRow>) =>
                patchRow(form.setFuel, f.id, patch);
              return (
                <tr key={f.id} className="border-b align-top">
                  <td className={TD}>
                    <RowDate value={f.date} onChange={set} />
                  </td>
                  <td className={TD}>
                    <CheckedField message={problem(`${f.id}.litres`)}>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        className="w-28 text-right font-mono"
                        aria-label="Litres"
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
                        aria-label="Rupees"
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
                        aria-label="Meter reading"
                        value={f.meterReading}
                        onChange={(e) => set({ meterReading: e.target.value })}
                      />
                    </CheckedField>
                  </td>
                  {column.open ? (
                    <td className={`${TD} border-l bg-surface-muted/50`}>
                      <div className="w-56">
                        <AccountSelect
                          aria-label="From Account"
                          value={f.fromAccountId || form.pettyCashId}
                          accounts={fuelFromAccounts}
                          onValueChange={(fromAccountId) =>
                            set({ fromAccountId })
                          }
                        />
                      </div>
                    </td>
                  ) : null}
                  <td className="py-2 pr-4 md:pr-6">
                    <RowActions
                      label={`fuel row ${i + 1}`}
                      onDuplicate={() =>
                        duplicateRow(form.setFuel, f.id, duplicateFuel)
                      }
                      onRemove={() => removeRow(form.setFuel, f.id)}
                    />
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
          value={`${formatNumber(form.totals.totalDistance, 0)} km`}
        />
        <Stat
          label="Total fuel"
          value={`${formatNumber(form.totals.totalFuel)} L`}
        />
        <Stat
          label="Litres / km"
          value={
            form.totals.litresPerKm === null
              ? "–"
              : formatNumber(form.totals.litresPerKm, 3)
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
              value={form.fuelLossLitres}
              onChange={(e) => form.setFuelLossLitres(e.target.value)}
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
              value={form.fuelLossAmount}
              onChange={(e) => form.setFuelLossAmount(e.target.value)}
            />
          </CheckedField>
        </div>
      </div>
    </section>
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
