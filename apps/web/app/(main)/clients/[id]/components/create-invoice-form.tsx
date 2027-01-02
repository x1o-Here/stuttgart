"use client";

import {
  formatInvoiceNumber,
  formatSequence,
  invoiceSequence,
} from "@stuttgart/shared/invoices/invoice-number";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useMemo,
  useState,
} from "react";
import CalendarPopover, {
  hasUnreadableDate,
} from "@/components/shared/calendar-popover";
import { CheckedField, ProblemCount } from "@/components/shared/checked-field";
import { OptionalMark } from "@/components/shared/optional-mark";
import { PageHeader } from "@/components/shared/page-header";
import { SectionLabel } from "@/components/shared/ruled-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/auth-context";
import { useDirty } from "@/hooks/use-dirty";
import { type Problems, useProblems } from "@/hooks/use-problems";
import { ApiError } from "@/lib/api-client";
import {
  type CashMemoDto,
  fetchCashMemo,
  useCashMemos,
} from "@/lib/data/cash-memos";
import { nextInvoiceSequence, saveInvoice } from "@/lib/data/ledger";
import { formatDate } from "@/lib/helpers/format-date";
import { notifyError, notifySuccess } from "@/lib/helpers/notify";
import {
  guardedNavigate,
  leavePage,
  useLeaveGuard,
} from "@/stores/use-leave-guard";
import { useLookupStore } from "@/stores/use-lookup-store";
import {
  amountCalculator,
  amountInWords,
  type ClientInvoiceDocument,
  type ClientSnapshot,
  calculateInvoiceTotals,
  type InvoiceTemplate,
  roundMoney,
  sumAmounts,
  type TemplateColumn,
} from "../invoice-model";
import { type UntickedMemo, UntickMemoDialog } from "./untick-memo-dialog";
import { VehiclePicker } from "./vehicle-picker";

const NEEDS = new Intl.ListFormat("en", { type: "conjunction" });
/** Base columns as they read in "Row 3 needs …"; custom ones use their own name. */
const NEED_LABEL: Record<string, string> = {
  date: "a date",
  vehicleNo: "a vehicle",
  quantity: "a quantity",
  rate: "a rate",
  amount: "an amount",
};

/** For lines with no vehicle ("-") or several ("Mix"). */
const VEHICLE_DEFAULT_OPTIONS = ["-", "Mix"] as const;

type DraftLine = {
  id: string;
  date: string;
  vehicleNo: string;
  description: string;
  quantity: string;
  rate: string;
  amount: string;
  customValues: Record<string, string>;
  /** Set on rows filled from a cash memo's trips while this form is open. */
  memoId?: string;
};

type CreateInvoiceFormProps = {
  client: ClientSnapshot;
  template: InvoiceTemplate;
  /** When set, the form updates this invoice instead of creating one. */
  invoice?: ClientInvoiceDocument;
  /** Organization setting: false = no VAT on this invoice. */
  vatRegistered?: boolean;
  /** Organization setting: middle part of new invoice numbers. */
  invoiceCode?: string;
};

function todayValue() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function toDateInput(value: Date) {
  if (!value.getTime()) return todayValue();
  const offset = value.getTimezoneOffset();
  return new Date(value.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function parseDateInput(value: string): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function lineFromInvoice(
  item: ClientInvoiceDocument["lineItems"][number],
  columns: TemplateColumn[],
): DraftLine {
  return {
    id: crypto.randomUUID(),
    date: toDateInput(item.date),
    vehicleNo: item.vehicleNo,
    description: item.description,
    quantity: String(item.quantity),
    rate: String(item.rate),
    amount: String(item.amount),
    customValues: Object.fromEntries(
      columns
        .filter((column) => !column.system)
        .map((column) => [
          column.key,
          item.customValues[column.key] !== undefined
            ? String(item.customValues[column.key])
            : "",
        ]),
    ),
  };
}

/** What a memo's trip becomes on the invoice. */
const tripRow = (memo: CashMemoDto, trip: CashMemoDto["trips"][number]) => ({
  date: toDateInput(new Date(trip.date)),
  vehicleNo: memo.vehicleName,
  description: `${trip.start} → ${trip.end}`,
});

/**
 * The rows a memo's trips became. Saved rows don't say which memo they're
 * from, so those are found by date, vehicle and route, one row for each trip.
 */
function rowsOfMemo(lines: DraftLine[], memo: CashMemoDto) {
  const found = new Set(
    lines.filter((line) => line.memoId === memo.id).map((line) => line.id),
  );
  if (found.size > 0) return found;
  for (const trip of memo.trips) {
    const row = tripRow(memo, trip);
    const match = lines.find(
      (line) =>
        !line.memoId &&
        !found.has(line.id) &&
        line.date === row.date &&
        line.vehicleNo === row.vehicleNo &&
        line.description.trim() === row.description,
    );
    if (match) found.add(match.id);
  }
  return found;
}

/** A row nothing has been typed into (the starting row of a new invoice). */
function isBlankLine(line: DraftLine) {
  return (
    !line.memoId &&
    !line.vehicleNo.trim() &&
    !line.description.trim() &&
    !line.rate.trim() &&
    !line.amount.trim() &&
    Object.values(line.customValues).every((value) => !value.trim())
  );
}

/** Description, and custom columns the template doesn't mark as required. */
function isOptionalColumn(column: TemplateColumn) {
  return column.system ? column.key === "description" : !column.required;
}

function newLine(columns: TemplateColumn[]): DraftLine {
  return {
    id: crypto.randomUUID(),
    date: todayValue(),
    vehicleNo: "",
    description: "",
    quantity: "1",
    rate: "",
    amount: "",
    customValues: Object.fromEntries(
      columns
        .filter((column) => !column.system)
        .map((column) => [column.key, ""]),
    ),
  };
}

/** Deductions often aren't about one vehicle, so they start at "-". */
function newDeduction(columns: TemplateColumn[]): DraftLine {
  return { ...newLine(columns), vehicleNo: "-" };
}

function formatMoney(value: number) {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function CreateInvoiceForm({
  client,
  template,
  invoice,
  vatRegistered = true,
  invoiceCode = "",
}: CreateInvoiceFormProps) {
  const router = useRouter();
  const { activeCompany, user } = useAuth();
  const isEditing = !!invoice;
  const vehicles = useLookupStore((state) => state.vehicles).filter(
    (vehicle) => vehicle.entityStatus,
  );
  const [taxInvoiceNo, setTaxInvoiceNo] = useState(
    () => invoice?.taxInvoiceNo ?? "",
  );
  const [invoiceDate, setInvoiceDate] = useState(() =>
    invoice ? toDateInput(invoice.date) : todayValue(),
  );
  /** True once the user types in the number, so the date no longer rewrites it. */
  const [numberTouched, setNumberTouched] = useState(isEditing);
  const [nextSequence, setNextSequence] = useState<number | null>(null);

  // New invoices look up the next free running number once.
  useEffect(() => {
    if (isEditing || !activeCompany) return;
    let cancelled = false;
    nextInvoiceSequence(activeCompany)
      .then((sequence) => {
        if (!cancelled) setNextSequence(sequence);
      })
      .catch((loadError) => {
        console.error("Failed to load the next invoice number", loadError);
        if (cancelled) return;
        notifyError(
          "Couldn’t load the next invoice number. Type it in, or reload the page.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [activeCompany, isEditing]);

  // Until the user types in the field, the number follows the invoice date.
  useEffect(() => {
    if (nextSequence === null || numberTouched) return;
    setTaxInvoiceNo(
      formatInvoiceNumber(
        parseDateInput(invoiceDate) ?? new Date(),
        nextSequence,
        invoiceCode,
      ),
    );
  }, [nextSequence, numberTouched, invoiceDate, invoiceCode]);

  const [deliveryDate, setDeliveryDate] = useState(() =>
    invoice ? toDateInput(invoice.delivery.date) : todayValue(),
  );
  const [placeOfSupply, setPlaceOfSupply] = useState(
    () => invoice?.delivery.address ?? client.address,
  );
  const [additionalInfo, setAdditionalInfo] = useState(
    () => invoice?.delivery.reference ?? "",
  );
  const [lines, setLines] = useState<DraftLine[]>(() =>
    invoice?.lineItems.length
      ? invoice.lineItems.map((item) => lineFromInvoice(item, template.columns))
      : [newLine(template.columns)],
  );
  /** Rows taken off the total, in their own table. */
  const [deductions, setDeductions] = useState<DraftLine[]>(
    () =>
      invoice?.deductions.map((item) =>
        lineFromInvoice(item, template.columns),
      ) ?? [],
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  /** The rate to put on every row. */
  const [sharedRate, setSharedRate] = useState("");

  // The cash memos this invoice bills: none, one or many. Ticking a memo adds
  // a row per trip; unticking it asks whether they go too. Editing rows afterwards
  // never changes which memos are billed.
  const [cashMemoIds, setCashMemoIds] = useState<string[]>(
    () => invoice?.cashMemos.map((memo) => memo.id) ?? [],
  );
  const [memoLoading, setMemoLoading] = useState<string | null>(null);
  const [unticked, setUnticked] = useState<UntickedMemo | null>(null);
  const [askUntick, setAskUntick] = useState(false);
  /** Rows left on the invoice by unticked memos, by memo. */
  const [keptRows, setKeptRows] = useState<Record<string, string[]>>({});
  const { data: draftMemos = [] } = useCashMemos(activeCompany ?? "", {
    clientId: client.id,
    status: "draft",
  });
  const memoOptions = useMemo(() => {
    const options = draftMemos.map((m) => ({
      id: m.id,
      label: `${formatSequence(m.billNo)} · ${m.vehicleName} · ${m.tripCount} ${m.tripCount === 1 ? "trip" : "trips"}`,
    }));
    // An edited invoice keeps offering its own (already invoiced) memos.
    for (const memo of invoice?.cashMemos ?? []) {
      if (!options.some((o) => o.id === memo.id)) {
        options.unshift({
          id: memo.id,
          label: `${formatSequence(memo.billNo)} · this invoice`,
        });
      }
    }
    return options;
  }, [draftMemos, invoice]);

  async function toggleCashMemo(id: string, checked: boolean) {
    if (checked && lines.some((line) => keptRows[id]?.includes(line.id))) {
      // Its rows were kept, so they're still here: don't add them again.
      setCashMemoIds((current) => [...current, id]);
      return;
    }
    if (!activeCompany) return;
    try {
      setMemoLoading(id);
      setError("");
      const memo = await fetchCashMemo(activeCompany, id);
      if (!checked) {
        const rows = rowsOfMemo(lines, memo);
        setUnticked({
          id,
          billNo: formatSequence(memo.billNo),
          rows: lines.flatMap((line, index) =>
            rows.has(line.id)
              ? {
                  id: line.id,
                  number: index + 1,
                  text: [
                    formatDate(parseDateInput(line.date)),
                    line.vehicleNo,
                    line.description,
                  ]
                    .filter(Boolean)
                    .join(" · "),
                }
              : [],
          ),
          missing: Math.max(0, memo.trips.length - rows.size),
        });
        setAskUntick(true);
        return;
      }
      setCashMemoIds((current) =>
        current.includes(id) ? current : [...current, id],
      );
      // One row per trip: date, vehicle and route, quantity 1. Rates are typed
      // in, or set for every row at once.
      const memoLines = memo.trips.map((trip) => ({
        ...newLine(template.columns),
        ...tripRow(memo, trip),
        memoId: id,
      }));
      // Blank rows (nothing typed in) make way for the memo's trips.
      setLines((current) => [
        ...current.filter((line) => line.memoId !== id && !isBlankLine(line)),
        ...memoLines,
      ]);
    } catch (memoError) {
      console.error("Failed to load the cash memo", memoError);
      setError("Couldn't load the cash memo's trips.");
    } finally {
      setMemoLoading(null);
    }
  }

  function untickMemo(removeRows: boolean) {
    if (!unticked) return;
    const rowIds = unticked.rows.map((row) => row.id);
    setCashMemoIds((current) => current.filter((id) => id !== unticked.id));
    if (!removeRows) {
      setKeptRows((current) => ({ ...current, [unticked.id]: rowIds }));
      return;
    }
    setLines((current) => {
      const kept = current.filter((line) => !rowIds.includes(line.id));
      return kept.length > 0 ? kept : [newLine(template.columns)];
    });
  }

  // Unsaved-changes guard for leaving the page. The auto-filled number
  // only counts once the user has typed in it.
  useLeaveGuard(
    useDirty({
      number: numberTouched ? taxInvoiceNo : null,
      invoiceDate,
      deliveryDate,
      placeOfSupply,
      additionalInfo,
      cashMemoIds,
      lines,
      deductions,
    }),
  );

  const paidAmount = invoice
    ? roundMoney(invoice.totalIncludingVat - invoice.outstandingAmount)
    : 0;

  const orderedColumns = template.columns;
  const customColumns = useMemo(
    () => template.columns.filter((column) => !column.system),
    [template.columns],
  );
  const calculator = useMemo(() => amountCalculator(template), [template]);
  /** Rows with Amount filled in from the template formula, when there is one. */
  const [resolvedLines, resolvedDeductions] = useMemo(() => {
    if (!calculator) return [lines, deductions];
    const resolve = (line: DraftLine) => {
      const values: Record<string, number> = {
        quantity: Number(line.quantity) || 0,
        rate: Number(line.rate) || 0,
      };
      for (const [key, value] of Object.entries(line.customValues)) {
        values[key] = Number(value) || 0;
      }
      return { ...line, amount: String(calculator.calculate(values)) };
    };
    return [lines.map(resolve), deductions.map(resolve)];
  }, [calculator, lines, deductions]);
  const subTotal = sumAmounts(resolvedLines);
  const deducted = sumAmounts(resolvedDeductions);
  const supplyValue = roundMoney(subTotal - deducted);
  const totals = useMemo(
    () => calculateInvoiceTotals(supplyValue, vatRegistered),
    [supplyValue, vatRegistered],
  );

  /** Changes one row, in whichever table it is. */
  function changeRow(id: string, change: (line: DraftLine) => DraftLine) {
    const apply = (current: DraftLine[]) =>
      current.map((line) => (line.id === id ? change(line) : line));
    setLines(apply);
    setDeductions(apply);
  }

  function updateLine(id: string, patch: Partial<DraftLine>) {
    changeRow(id, (line) => ({ ...line, ...patch }));
  }

  function updateCustomValue(id: string, key: string, value: string) {
    changeRow(id, (line) => ({
      ...line,
      customValues: { ...line.customValues, [key]: value },
    }));
  }

  const sharedRateValid =
    sharedRate.trim() !== "" && Number.isFinite(Number(sharedRate));

  function applySharedRate() {
    if (!sharedRateValid) return;
    setLines((current) =>
      current.map((line) => ({ ...line, rate: sharedRate })),
    );
    setSharedRate("");
  }

  /** Everything wrong with the form right now, by field. */
  function findProblems(): Problems {
    const found: Problems = {};
    if (!taxInvoiceNo.trim()) {
      found.number = "Enter the invoice number.";
    } else if (invoiceSequence(taxInvoiceNo) === null) {
      found.number = `Must end with its running number, e.g. ${formatInvoiceNumber(new Date(), nextSequence ?? 124, invoiceCode)}.`;
    }
    if (!invoiceDate) found.invoiceDate = "Enter the invoice date.";
    if (!deliveryDate) found.deliveryDate = "Enter the delivery date.";
    if (!placeOfSupply.trim()) found.place = "Enter the place of supply.";
    if (lines.length === 0) found.form = "Add at least one row.";

    const isNumber = (value: string) =>
      value.trim() !== "" && Number.isFinite(Number(value));
    for (const line of resolvedDeductions) {
      if (isNumber(line.amount) && Number(line.amount) <= 0) {
        // A calculated amount can't be typed in, so point at the rate.
        const field = calculator?.refs.includes("rate") ? "rate" : "amount";
        found[`${line.id}.${field}`] = "Enter a number above 0.";
      }
    }
    if (deductions.length > 0 && supplyValue < 0) {
      found.form = "Deductions can’t be more than the cost breakdown.";
    }
    for (const line of [...resolvedLines, ...resolvedDeductions]) {
      if (!line.date) found[`${line.id}.date`] = "Enter the date.";
      if (!line.vehicleNo)
        found[`${line.id}.vehicleNo`] = "Select the vehicle.";
      for (const key of ["quantity", "rate", "amount"] as const) {
        if (!isNumber(line[key]))
          found[`${line.id}.${key}`] = "Enter a number.";
      }
      for (const column of customColumns) {
        const value = String(line.customValues[column.key] ?? "").trim();
        const key = `${line.id}.${column.key}`;
        if (!value) {
          if (column.required) found[key] = `Enter ${column.label}.`;
        } else if (column.type === "number" || column.type === "decimal") {
          if (!isNumber(value)) found[key] = "Enter a number.";
        } else if (column.type === "date" && !parseDateInput(value)) {
          found[key] = "Enter a date.";
        }
      }
    }
    return found;
  }
  const { count, problem, check } = useProblems(findProblems());

  /** "Row 3 needs a vehicle and a rate." for each row with marked fields. */
  const needsOf = (rows: DraftLine[], name: string) =>
    rows.flatMap((line, index) => {
      const missing = orderedColumns
        .filter((column) => problem(`${line.id}.${column.key}`))
        .map((column) => NEED_LABEL[column.key] ?? column.label);
      return missing.length > 0
        ? [`${name} ${index + 1} needs ${NEEDS.format(missing)}.`]
        : [];
    });
  const rowNeeds = [
    ...needsOf(lines, "Row"),
    ...needsOf(deductions, "Deduction"),
  ];

  async function createInvoice() {
    if (!activeCompany || !user) return;
    setError("");
    if (!check() || hasUnreadableDate()) return;

    try {
      setSaving(true);
      setError("");
      const savedId = await saveInvoice({
        activeCompany,
        cashMemoIds,
        additionalInfo,
        client,
        customColumns,
        deductions: resolvedDeductions,
        deliveryDate,
        invoice,
        invoiceDate,
        lines: resolvedLines,
        paidAmount,
        placeOfSupply,
        taxInvoiceNo,
        template,
        totals,
        user,
      });
      leavePage(router, `/clients/${client.id}/invoices/${savedId}`);
      notifySuccess(
        `Invoice ${isEditing ? "saved" : "created"} · ${taxInvoiceNo.trim()}`,
      );
    } catch (createError) {
      console.error(
        isEditing ? "Failed to update invoice" : "Failed to create invoice",
        createError,
      );
      setError(
        createError instanceof ApiError
          ? createError.message
          : isEditing
            ? "Failed to update the invoice."
            : "Failed to create the invoice.",
      );
      setSaving(false);
    }
  }

  function dynamicInput(column: TemplateColumn, line: DraftLine) {
    const value = line.customValues[column.key] ?? "";
    if (column.type === "vehicle") {
      return (
        <VehiclePicker
          value={value}
          vehicles={vehicles}
          defaultOptions={VEHICLE_DEFAULT_OPTIONS}
          onChange={(next) => updateCustomValue(line.id, column.key, next)}
        />
      );
    }

    if (column.type === "date") {
      return (
        <CalendarPopover
          value={parseDateInput(value)}
          onChange={(date) =>
            updateCustomValue(
              line.id,
              column.key,
              date ? toDateInput(date) : "",
            )
          }
        />
      );
    }

    return (
      <Input
        type={
          column.type === "number" || column.type === "decimal"
            ? "number"
            : "text"
        }
        step={column.type === "decimal" ? "0.01" : undefined}
        value={value}
        placeholder={column.label}
        onChange={(event) =>
          updateCustomValue(line.id, column.key, event.target.value)
        }
      />
    );
  }

  function renderSystemCell(
    column: TemplateColumn,
    line: DraftLine,
    rowName: string,
  ) {
    switch (column.key) {
      case "date":
        return (
          <CalendarPopover
            value={parseDateInput(line.date)}
            onChange={(date) => {
              if (date) updateLine(line.id, { date: toDateInput(date) });
            }}
          />
        );
      case "vehicleNo":
        return (
          <VehiclePicker
            value={line.vehicleNo}
            vehicles={vehicles}
            defaultOptions={VEHICLE_DEFAULT_OPTIONS}
            onChange={(vehicleNo) => updateLine(line.id, { vehicleNo })}
          />
        );
      case "description":
        return (
          <Input
            value={line.description}
            placeholder={column.label}
            onChange={(event) =>
              updateLine(line.id, { description: event.target.value })
            }
          />
        );
      case "quantity":
        return (
          <Input
            type="number"
            step="any"
            value={line.quantity}
            onChange={(event) =>
              updateLine(line.id, { quantity: event.target.value })
            }
          />
        );
      case "rate":
        return (
          <Input
            type="number"
            step="0.01"
            value={line.rate}
            onChange={(event) =>
              updateLine(line.id, { rate: event.target.value })
            }
          />
        );
      case "amount":
        if (calculator) {
          const computed =
            [...resolvedLines, ...resolvedDeductions].find(
              (item) => item.id === line.id,
            )?.amount ?? "0";
          return (
            <Input
              readOnly
              tabIndex={-1}
              aria-label={`Amount, ${rowName}`}
              title="Calculated from the template's amount formula"
              className="bg-surface-muted text-right font-mono"
              value={formatMoney(Number(computed) || 0)}
            />
          );
        }
        return (
          <Input
            type="number"
            step="0.01"
            value={line.amount}
            onChange={(event) =>
              updateLine(line.id, { amount: event.target.value })
            }
          />
        );
      default:
        return dynamicInput(column, line);
    }
  }

  /** The cost breakdown and the deductions share the template's columns. */
  function renderRows(
    rows: DraftLine[],
    setRows: Dispatch<SetStateAction<DraftLine[]>>,
    rowName: string,
    minRows: number,
  ) {
    return (
      <div className="overflow-auto border-t">
        <table className="w-full min-w-max text-sm">
          <thead className="bg-surface-muted">
            <tr>
              {orderedColumns.map((column) => (
                <th
                  key={column.id}
                  className="border-b px-2 py-2 text-left font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-muted-foreground first:pl-4 md:first:pl-6"
                >
                  {column.label}
                  {isOptionalColumn(column) ? (
                    <>
                      {" "}
                      <OptionalMark />
                    </>
                  ) : null}
                </th>
              ))}
              <th className="w-12 border-b pr-4 md:pr-6" />
            </tr>
          </thead>
          <tbody>
            {rows.map((line, index) => (
              <tr key={line.id} className="border-b align-top">
                {orderedColumns.map((column) => (
                  <td
                    key={column.id}
                    className={`px-2 py-2 first:pl-4 md:first:pl-6 ${
                      column.key === "no" ? "" : "min-w-32"
                    }`}
                  >
                    {column.key === "no" ? (
                      index + 1
                    ) : (
                      <CheckedField
                        message={problem(`${line.id}.${column.key}`)}
                      >
                        {column.system
                          ? renderSystemCell(
                              column,
                              line,
                              `${rowName} ${index + 1}`,
                            )
                          : dynamicInput(column, line)}
                      </CheckedField>
                    )}
                  </td>
                ))}
                <td className="py-2 pr-4 md:pr-6">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${rowName} ${index + 1}`}
                    className="text-muted-foreground hover:bg-danger-soft hover:text-destructive"
                    disabled={rows.length <= minRows}
                    onClick={() =>
                      setRows((current) =>
                        current.filter((item) => item.id !== line.id),
                      )
                    }
                  >
                    <Trash2 />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const backHref = isEditing
    ? `/clients/${client.id}/invoices/${invoice.id}`
    : `/clients/${client.id}`;

  return (
    <div className="page">
      <PageHeader
        back={{
          href: backHref,
          label: isEditing
            ? `Invoice ${invoice.taxInvoiceNo || ""}`.trim()
            : client.name,
        }}
        eyebrow={`${client.name}`}
        lead={isEditing ? "Edit" : "New"}
        title={isEditing ? "tax invoice." : "tax invoice."}
        description={
          taxInvoiceNo.trim() ? `No ${taxInvoiceNo.trim()}` : "Not numbered yet"
        }
      />

      <section className="grid gap-4 px-4 py-5 md:grid-cols-3 md:px-6">
        <div className="md:col-span-3">
          <SectionLabel>01 / Invoice details</SectionLabel>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="invoice-no">Tax invoice no</Label>
          <CheckedField message={problem("number")}>
            <Input
              id="invoice-no"
              className="font-mono"
              value={taxInvoiceNo}
              onChange={(event) => {
                setNumberTouched(true);
                setTaxInvoiceNo(event.target.value);
              }}
            />
          </CheckedField>
          {nextSequence !== null &&
          invoiceSequence(taxInvoiceNo) !== nextSequence ? (
            <p className="text-xs text-muted-foreground">
              Next free number is{" "}
              <span className="font-mono">
                {String(nextSequence).padStart(4, "0")}
              </span>
              .
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <Label>Date of invoice</Label>
          <CalendarPopover
            value={parseDateInput(invoiceDate)}
            onChange={(date) => {
              if (date) setInvoiceDate(toDateInput(date));
            }}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label>Date of delivery</Label>
          <CalendarPopover
            value={parseDateInput(deliveryDate)}
            onChange={(date) => {
              if (date) setDeliveryDate(toDateInput(date));
            }}
          />
        </div>
        <div className="flex flex-col gap-2 md:col-span-2">
          <Label htmlFor="invoice-place">Place of supply</Label>
          <CheckedField message={problem("place")}>
            <Textarea
              id="invoice-place"
              rows={2}
              value={placeOfSupply}
              onChange={(event) => setPlaceOfSupply(event.target.value)}
            />
          </CheckedField>
        </div>
        <div className="flex flex-col gap-2">
          <Label>
            Cash memos <OptionalMark />
          </Label>
          {memoOptions.length === 0 ? (
            <p className="rounded-md border px-3 py-2 text-sm text-muted-foreground">
              No draft memos for this client.
            </p>
          ) : (
            <div className="flex max-h-40 flex-col divide-y overflow-y-auto rounded-md border">
              {memoOptions.map((m) => {
                const inputId = `invoice-memo-${m.id}`;
                return (
                  <div key={m.id} className="flex items-center gap-2 px-3 py-2">
                    <Checkbox
                      id={inputId}
                      checked={cashMemoIds.includes(m.id)}
                      disabled={memoLoading !== null}
                      onCheckedChange={(checked) =>
                        void toggleCashMemo(m.id, checked === true)
                      }
                    />
                    <Label
                      htmlFor={inputId}
                      className="font-mono text-sm font-normal"
                    >
                      {m.label}
                    </Label>
                  </div>
                );
              })}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {memoLoading
              ? "Reading the memo’s trips…"
              : cashMemoIds.length === 0
                ? "Tick any number of draft memos to add their trips as rows."
                : `${cashMemoIds.length} ${cashMemoIds.length === 1 ? "memo" : "memos"} on this invoice.`}
          </p>
        </div>
        <UntickMemoDialog
          memo={unticked}
          open={askUntick}
          onOpenChange={setAskUntick}
          onUntick={untickMemo}
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor="invoice-info">
            Additional information <OptionalMark />
          </Label>
          <Input
            id="invoice-info"
            value={additionalInfo}
            onChange={(event) => setAdditionalInfo(event.target.value)}
          />
        </div>
      </section>

      <section className="flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:flex-nowrap md:px-6">
          <SectionLabel>02 / Cost breakdown</SectionLabel>
          {lines.length > 1 ? (
            <div className="flex shrink-0 items-center gap-2">
              <Input
                type="number"
                step="0.01"
                aria-label="Rate for all rows"
                placeholder="Rate"
                className="h-8 w-28"
                value={sharedRate}
                onChange={(event) => setSharedRate(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") applySharedRate();
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!sharedRateValid}
                onClick={applySharedRate}
              >
                Apply rate to all rows
              </Button>
            </div>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setLines((current) => [...current, newLine(template.columns)])
            }
          >
            <Plus />
            Add row
          </Button>
        </div>

        {renderRows(lines, setLines, "row", 1)}
        {deductions.length === 0 ? (
          <div className="px-4 py-3 md:px-6">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeductions([newDeduction(template.columns)])}
            >
              <Plus />
              Deductions
            </Button>
          </div>
        ) : null}
      </section>

      {deductions.length > 0 ? (
        <section className="flex flex-col">
          <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
            <SectionLabel>03 / Deductions</SectionLabel>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setDeductions((current) => [
                  ...current,
                  newDeduction(template.columns),
                ])
              }
            >
              <Plus />
              Add deduction
            </Button>
          </div>
          {renderRows(deductions, setDeductions, "deduction", 0)}
        </section>
      ) : null}

      <section className="flex flex-col gap-4 px-4 py-5 md:flex-row md:items-start md:justify-between md:px-6">
        <SectionLabel>
          {deductions.length > 0 ? "04 / Totals" : "03 / Totals"}
        </SectionLabel>
        <dl className="w-full max-w-md divide-y rounded-md border text-sm md:ml-auto">
          {deductions.length > 0 ? (
            <>
              <div className="flex justify-between gap-4 px-4 py-2">
                <dt className="text-muted-foreground">Sub total</dt>
                <dd className="font-mono tabular-nums">
                  {formatMoney(subTotal)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-2">
                <dt className="text-muted-foreground">Less: deductions</dt>
                <dd className="font-mono tabular-nums">
                  ({formatMoney(deducted)})
                </dd>
              </div>
            </>
          ) : null}
          <div className="flex justify-between gap-4 px-4 py-2">
            <dt className="text-muted-foreground">Total value of supply</dt>
            <dd className="font-mono tabular-nums">
              {formatMoney(totals.supplyValue)}
            </dd>
          </div>
          {vatRegistered ? (
            <div className="flex justify-between gap-4 px-4 py-2">
              <dt className="text-muted-foreground">VAT (18%)</dt>
              <dd className="font-mono tabular-nums">
                {formatMoney(totals.vatAmount)}
              </dd>
            </div>
          ) : null}
          <div className="flex items-baseline justify-between gap-4 bg-surface-muted px-4 py-3">
            <dt className="font-medium">
              {vatRegistered ? "Total including VAT" : "Total"}
            </dt>
            <dd className="flex items-baseline gap-2">
              <span className="font-mono text-xs text-muted-foreground">
                LKR
              </span>
              <span className="font-mono text-2xl font-light tabular-nums">
                {formatMoney(totals.totalIncludingVat)}
              </span>
            </dd>
          </div>
          <p className="px-4 py-2 text-xs text-muted-foreground">
            {amountInWords(totals.totalIncludingVat)}
          </p>
        </dl>
      </section>

      <div className="sticky bottom-4 z-10 mt-auto flex flex-col gap-3 px-4 py-3 shadow-card sm:flex-row sm:items-center sm:justify-between md:px-6">
        {error || problem("form") ? (
          <p role="alert" className="text-sm text-destructive">
            {error || problem("form")}
          </p>
        ) : count > 0 ? (
          <div className="flex min-w-0 flex-col gap-1">
            <ProblemCount count={count} />
            {rowNeeds.length > 0 ? (
              <p className="text-sm text-muted-foreground">
                {rowNeeds.slice(0, 2).join(" ")}
                {rowNeeds.length > 2
                  ? ` And ${rowNeeds.length - 2} more ${rowNeeds.length === 3 ? "row" : "rows"}.`
                  : ""}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="font-mono text-xs tabular-nums text-muted-foreground">
            {lines.length} {lines.length === 1 ? "line" : "lines"} · LKR{" "}
            {formatMoney(totals.totalIncludingVat)}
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
          <Button
            type="button"
            disabled={saving}
            onClick={() => void createInvoice()}
          >
            {saving
              ? isEditing
                ? "Saving…"
                : "Creating…"
              : isEditing
                ? "Save changes"
                : "Create invoice"}
          </Button>
        </div>
      </div>
    </div>
  );
}
