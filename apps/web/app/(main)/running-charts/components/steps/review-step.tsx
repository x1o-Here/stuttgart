"use client";

import { tripDistance } from "@stuttgart/shared/running-charts/totals";
import { AccountSelect } from "@/components/shared/account-select";
import { CheckedField } from "@/components/shared/checked-field";
import { SectionLabel } from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/helpers/format-date";
import { formatMoney, formatNumber, parseDateInput } from "../chart-format";
import {
  CHART_STEPS,
  type ChartStep,
  isBlankFuel,
  type StepProps,
} from "../use-chart-form";

/** The whole chart at a glance, and the one thing left to decide: the balance. */
export function ReviewStep({
  form,
  problem,
  goTo,
}: StepProps & { goTo: (step: ChartStep) => void }) {
  const { totals } = form;
  const driver = form.employees.find((e) => e.id === form.driverId)?.name;
  const assistant = form.employees.find((e) => e.id === form.assistantId)?.name;
  const startDate = parseDateInput(form.startDate);
  const rupees = form.fuel.reduce((s, f) => s + (Number(f.rupees) || 0), 0);
  const fuelRows = form.fuel.filter((f) => !isBlankFuel(f)).length;
  const loss = [
    form.fuelLossLitres
      ? `${formatNumber(Number(form.fuelLossLitres))} L`
      : null,
    form.fuelLossAmount
      ? `LKR ${formatMoney(Number(form.fuelLossAmount))}`
      : null,
  ].filter(Boolean);
  const amount = `LKR ${formatMoney(Math.abs(totals.balance))}`;

  return (
    <>
      <section className="flex flex-col">
        <div className="px-4 py-4 md:px-6">
          <SectionLabel>Review</SectionLabel>
        </div>
        <Block step="details" goTo={goTo}>
          <Facts
            facts={[
              ["Serial no", form.serialNo || "–"],
              ["Start date", startDate ? formatDate(startDate) : "–"],
              ["Vehicle", form.vehicle?.name ?? "–"],
              ["Driver", driver ?? "–"],
              ["Assistant", assistant ?? "–"],
            ]}
          />
        </Block>
        <Block step="trips" goTo={goTo}>
          <ol className="flex flex-col gap-2 text-sm">
            {form.trips.map((t, i) => {
              const km =
                t.startMeter && t.endMeter
                  ? tripDistance({
                      startMeter: Number(t.startMeter),
                      endMeter: Number(t.endMeter),
                    })
                  : null;
              return (
                <li key={t.id} className="flex items-baseline gap-3">
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    {t.start || "–"} → {t.end || "–"}
                    {t.company ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · {t.company}
                      </span>
                    ) : null}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {km === null ? "–" : `${formatNumber(km, 0)} km`}
                  </span>
                </li>
              );
            })}
          </ol>
        </Block>
        <Block step="fuel" goTo={goTo}>
          {fuelRows === 0 && loss.length === 0 ? (
            <p className="text-sm text-muted-foreground">No fuel recorded.</p>
          ) : (
            <Facts
              facts={[
                [
                  "Total distance",
                  `${formatNumber(totals.totalDistance, 0)} km`,
                ],
                ["Total fuel", `${formatNumber(totals.totalFuel)} L`],
                ["Rupees", `LKR ${formatMoney(rupees)}`],
                ["Fuel loss", loss.join(" · ") || "–"],
              ]}
            />
          )}
        </Block>
        <Block step="cash" goTo={goTo}>
          <Facts
            facts={[
              ["Given to driver", `LKR ${formatMoney(totals.totalAdvances)}`],
              ["Spent by driver", `LKR ${formatMoney(totals.totalExpenses)}`],
              [
                totals.balance >= 0 ? "Left with driver" : "Driver is short",
                amount,
              ],
            ]}
          />
        </Block>
      </section>
      {totals.balance === 0 ? null : (
        <section className="flex flex-col gap-2 px-4 py-5 md:px-6">
          <Label htmlFor="rc-settlement" className="leading-snug">
            {totals.balance > 0
              ? `${driver ?? "The driver"} has ${amount} left. Where does it go back to?`
              : `${driver ?? "The driver"} is short ${amount}. Which account pays it?`}
          </Label>
          <div className="max-w-md">
            <CheckedField message={problem("settlement")}>
              <AccountSelect
                id="rc-settlement"
                value={form.settlementAccountId}
                onValueChange={form.setSettlementAccountId}
                accounts={form.otherAccounts}
              />
            </CheckedField>
          </div>
          <p className="text-xs text-muted-foreground">
            {totals.balance > 0
              ? `Moves from ${form.vehicleAccountName} to the account you choose.`
              : `Moves from the account you choose to ${form.vehicleAccountName}.`}
          </p>
        </section>
      )}
    </>
  );
}

/** One step's summary, with a way back to it. */
function Block({
  step,
  goTo,
  children,
}: {
  step: ChartStep;
  goTo: (step: ChartStep) => void;
  children: React.ReactNode;
}) {
  const label = CHART_STEPS.find((s) => s.key === step)?.label;
  return (
    <div className="grid gap-3 border-t px-4 py-4 md:grid-cols-[10rem_1fr_auto] md:gap-6 md:px-6">
      <div className="flex items-center justify-between gap-3 md:contents">
        <h3 className="text-sm font-medium">{label}</h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="md:order-last"
          aria-label={`Edit ${label}`}
          onClick={() => goTo(step)}
        >
          Edit
        </Button>
      </div>
      {children}
    </div>
  );
}

function Facts({ facts }: { facts: [label: string, value: string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm lg:grid-cols-5">
      {facts.map(([label, value]) => (
        <div key={label} className="flex min-w-0 flex-col gap-1">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
