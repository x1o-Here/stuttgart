"use client";

import { formatInvoiceNumber } from "@stuttgart/shared/invoices/invoice-number";
import { companySettingsSchema } from "@stuttgart/shared/schemas/identity";
import { useState } from "react";
import { OptionalMark } from "@/components/shared/optional-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CompanyRecord } from "@/lib/companies/types";
import { updateCompanySettings } from "@/lib/data/identity";
import { dataChanged } from "@/lib/data/live";
import { errorMessage } from "@/lib/helpers/error-message";
import { notifySuccess } from "@/lib/helpers/notify";

/** Settings → Organization → Invoices: the number code and who cheques are payable to. */
export function InvoiceSettings({
  company,
  canManage,
}: {
  company: CompanyRecord;
  canManage: boolean;
}) {
  const [code, setCode] = useState(company.invoiceCode);
  const [payee, setPayee] = useState(company.chequePayee);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const parsed = companySettingsSchema.safeParse({
    invoiceCode: code,
    chequePayee: payee,
  });
  const codeError = parsed.success
    ? null
    : parsed.error.issues.find((issue) => issue.path[0] === "invoiceCode")
        ?.message;
  const changed =
    code.trim().toUpperCase() !== company.invoiceCode ||
    payee.trim() !== company.chequePayee;

  async function save() {
    if (!parsed.success) return;
    const { invoiceCode = "", chequePayee = "" } = parsed.data;
    try {
      setSaving(true);
      setError("");
      await updateCompanySettings(company.id, { invoiceCode, chequePayee });
      setCode(invoiceCode);
      setPayee(chequePayee);
      dataChanged();
      notifySuccess("Invoice settings saved");
    } catch (saveError) {
      console.error("Failed to save the invoice settings", saveError);
      setError(
        errorMessage(
          saveError,
          "Couldn’t save the invoice settings. Please try again.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      className="flex max-w-3xl flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="invoice-code">
            Invoice number code <OptionalMark />
          </Label>
          <Input
            id="invoice-code"
            className="font-mono uppercase"
            value={code}
            disabled={!canManage || saving}
            aria-invalid={codeError ? true : undefined}
            onChange={(event) => setCode(event.target.value)}
          />
          {codeError ? (
            <p className="text-xs text-destructive">{codeError}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              New invoices are numbered like{" "}
              <span className="font-mono">
                {formatInvoiceNumber(new Date(), 124, code.toUpperCase())}
              </span>
              . Existing numbers don’t change.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="cheque-payee">
            Cheques payable to <OptionalMark />
          </Label>
          <Input
            id="cheque-payee"
            maxLength={160}
            placeholder={company.name}
            value={payee}
            disabled={!canManage || saving}
            onChange={(event) => setPayee(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Printed at the end of every invoice. Leave it empty to use the
            company name.
          </p>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {canManage ? (
        <Button
          type="submit"
          variant="outline"
          className="self-start"
          disabled={saving || !changed || !parsed.success}
        >
          {saving ? "Saving…" : "Save invoice settings"}
        </Button>
      ) : null}
    </form>
  );
}
