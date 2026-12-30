"use client";

import { AccountSelect } from "@/components/shared/account-select";
import { CheckedField } from "@/components/shared/checked-field";
import { OptionalMark } from "@/components/shared/optional-mark";
import { RowActions } from "@/components/shared/row-actions";
import { SectionLabel } from "@/components/shared/ruled-dialog";
import { Input } from "@/components/ui/input";
import {
  duplicateRow,
  patchRow,
  removeRow,
} from "../../../trip-records/components/trip-rows";
import { TD, TH } from "../chart-format";
import {
  type AdvanceRow,
  BATA,
  duplicateAdvance,
  duplicateExpense,
  type ExpenseRow,
  newAdvance,
  newExpense,
  type StepProps,
} from "../use-chart-form";
import { AccountLine, useAccountColumn } from "./account-line";
import { DriverBalance } from "./driver-balance";
import { AddRowButton, EmptyRow, RowDate } from "./row-parts";

export function CashStep({ form, problem }: StepProps) {
  const given = useAccountColumn(
    form.advances.map((a) => a.fromAccountId),
    form.pettyCashId,
  );
  const spent = useAccountColumn(
    form.expenses.map((e) => e.toAccountId),
    form.expensesAccountId,
  );
  return (
    <>
      <section className="flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
          <SectionLabel>Given to driver</SectionLabel>
          <AddRowButton
            label="Add advance"
            onClick={() =>
              form.setAdvances((rows) => [...rows, newAdvance(form.startDate)])
            }
          />
        </div>
        <AccountLine
          from={form.pettyCashName}
          to={form.vehicleAccountName}
          side="from"
          rows="advances"
          column={given}
          onReset={() =>
            form.setAdvances((rows) =>
              rows.map((r) => ({ ...r, fromAccountId: "" })),
            )
          }
        />
        <div className="overflow-auto border-t">
          <table className="w-full min-w-max text-sm">
            <thead className="bg-surface-muted">
              <tr>
                <th className={TH}>Date</th>
                <th className={TH}>
                  Voucher no <OptionalMark />
                </th>
                <th className={TH}>Amount</th>
                {given.open ? (
                  <th className={`${TH} border-l`}>
                    From Account → {form.vehicleAccountName}
                  </th>
                ) : null}
                <th className="w-20 border-b pr-4 md:pr-6" />
              </tr>
            </thead>
            <tbody>
              {form.advances.length === 0 ? (
                <EmptyRow columns={given.open ? 5 : 4}>
                  Nothing given to the driver.
                </EmptyRow>
              ) : null}
              {form.advances.map((a, i) => {
                const set = (patch: Partial<AdvanceRow>) =>
                  patchRow(form.setAdvances, a.id, patch);
                return (
                  <tr key={a.id} className="border-b align-top">
                    <td className={TD}>
                      <RowDate value={a.date} onChange={set} />
                    </td>
                    <td className={TD}>
                      <Input
                        className="w-32 font-mono"
                        aria-label="Voucher no"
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
                          aria-label="Amount given"
                          value={a.amount}
                          onChange={(e) => set({ amount: e.target.value })}
                        />
                      </CheckedField>
                    </td>
                    {given.open ? (
                      <td className={`${TD} border-l bg-surface-muted/50`}>
                        <div className="w-56">
                          <AccountSelect
                            aria-label="From Account"
                            value={a.fromAccountId || form.pettyCashId}
                            accounts={form.otherAccounts}
                            onValueChange={(fromAccountId) =>
                              set({ fromAccountId })
                            }
                          />
                        </div>
                      </td>
                    ) : null}
                    <td className="py-2 pr-4 md:pr-6">
                      <RowActions
                        label={`advance ${i + 1}`}
                        onDuplicate={() =>
                          duplicateRow(form.setAdvances, a.id, duplicateAdvance)
                        }
                        onRemove={() => removeRow(form.setAdvances, a.id)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
          <SectionLabel>Spent by driver</SectionLabel>
          <AddRowButton
            label="Add expense"
            onClick={() =>
              form.setExpenses((rows) => [...rows, newExpense(form.startDate)])
            }
          />
        </div>
        <AccountLine
          from={form.vehicleAccountName}
          to={form.expensesAccountName}
          side="to"
          rows="expenses"
          column={spent}
          onReset={() =>
            form.setExpenses((rows) =>
              rows.map((r) => ({ ...r, toAccountId: "" })),
            )
          }
        />
        <div className="overflow-auto border-t">
          <table className="w-full min-w-max text-sm">
            <thead className="bg-surface-muted">
              <tr>
                <th className={TH}>Date</th>
                <th className={TH}>Description</th>
                <th className={TH}>Amount</th>
                {spent.open ? (
                  <th className={`${TH} border-l`}>
                    {form.vehicleAccountName} → To Account
                  </th>
                ) : null}
                <th className="w-20 border-b pr-4 md:pr-6" />
              </tr>
            </thead>
            <tbody>
              {form.expenses.map((e, i) => {
                const set = (patch: Partial<ExpenseRow>) =>
                  patchRow(form.setExpenses, e.id, patch);
                return (
                  <tr key={e.id} className="border-b align-top">
                    <td className={TD}>
                      <RowDate value={e.date} onChange={set} />
                    </td>
                    <td className={TD}>
                      <CheckedField message={problem(`${e.id}.description`)}>
                        <Input
                          className="min-w-64"
                          aria-label="Description"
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
                          aria-label="Amount spent"
                          value={e.amount}
                          onChange={(ev) => set({ amount: ev.target.value })}
                        />
                      </CheckedField>
                    </td>
                    {spent.open ? (
                      <td className={`${TD} border-l bg-surface-muted/50`}>
                        <div className="w-56">
                          <AccountSelect
                            aria-label="To Account"
                            value={e.toAccountId || form.expensesAccountId}
                            accounts={form.otherAccounts}
                            onValueChange={(toAccountId) =>
                              set({ toAccountId })
                            }
                          />
                        </div>
                      </td>
                    ) : null}
                    <td className="py-2 pr-4 md:pr-6">
                      <RowActions
                        label={`expense ${i + 1}`}
                        onDuplicate={() =>
                          duplicateRow(form.setExpenses, e.id, duplicateExpense)
                        }
                        onRemove={() => removeRow(form.setExpenses, e.id)}
                        removeDisabled={e.isBata}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="flex px-4 py-5 md:px-6">
        <DriverBalance totals={form.totals}>
          {form.totals.balance > 0
            ? "You’ll choose where it goes back to in Review."
            : form.totals.balance < 0
              ? "You’ll choose which account pays it in Review."
              : "Nothing to settle."}
        </DriverBalance>
      </section>
    </>
  );
}
