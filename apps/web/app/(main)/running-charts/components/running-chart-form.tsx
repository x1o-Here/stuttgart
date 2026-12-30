"use client";

import { formatSequence } from "@stuttgart/shared/invoices/invoice-number";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { hasUnreadableDate } from "@/components/shared/calendar-popover";
import { ProblemCount } from "@/components/shared/checked-field";
import { PageHeader } from "@/components/shared/page-header";
import { StepBar } from "@/components/shared/step-bar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useDirty } from "@/hooks/use-dirty";
import { useOrigin } from "@/hooks/use-origin";
import { type Problems, useProblems } from "@/hooks/use-problems";
import { ApiError } from "@/lib/api-client";
import {
  createRunningChart,
  type RunningChartDto,
  updateRunningChart,
} from "@/lib/data/running-charts";
import {
  type ChartDraft,
  saveTripRecordDraft,
} from "@/lib/data/trip-record-drafts";
import { notifySuccess } from "@/lib/helpers/notify";
import {
  guardedNavigate,
  leavePage,
  useLeaveGuard,
} from "@/stores/use-leave-guard";
import { formatMoney, formatNumber } from "./chart-format";
import { CashStep } from "./steps/cash-step";
import { DetailsStep } from "./steps/details-step";
import { FuelStep } from "./steps/fuel-step";
import { ReviewStep } from "./steps/review-step";
import { TripsStep } from "./steps/trips-step";
import { CHART_STEPS, type ChartStep, useChartForm } from "./use-chart-form";

type Props = {
  /** When set, the form edits this chart. */
  chart?: RunningChartDto;
  /** Preselects the vehicle on a new chart (from the vehicle page). */
  initialVehicleId?: string;
  /** Starts a new chart from this draft; saving goes back to it. */
  draft?: { id: string; version: number; data: ChartDraft };
};

/**
 * A running chart in five steps. A new chart opens them one by one and is
 * created from Review; a saved one can be opened and saved at any step.
 */
export default function RunningChartForm({
  chart,
  initialVehicleId,
  draft: latestDraft,
}: Props) {
  const router = useRouter();
  const origin = useOrigin();
  const { activeCompany } = useAuth();
  const isEditing = !!chart;
  // As opened: a later version loaded in the background isn't what's on screen.
  const [draft] = useState(latestDraft);
  const form = useChartForm(chart, initialVehicleId, draft?.data);
  const { totals, vehicle } = form;

  const [index, setIndex] = useState(() =>
    Math.min(draft?.data.step ?? 0, CHART_STEPS.length - 1),
  );
  /** The furthest step reached; every step up to it can be opened. */
  const [reached, setReached] = useState(
    isEditing ? CHART_STEPS.length : (draft?.data.reached ?? 0),
  );
  const stepRef = useRef<HTMLDivElement>(null);
  const step = CHART_STEPS[index];
  const next = CHART_STEPS[index + 1];

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const dirty = useDirty(form.snapshot);
  useLeaveGuard(dirty);

  const problems = form.findProblems();
  const { count, shown, problem, check } = useProblems(
    Object.assign({}, ...Object.values(problems)) as Problems,
  );
  const marked = (key: ChartStep) => shown.some((k) => problems[key][k]);

  function open(to: number) {
    setIndex(to);
    setReached((furthest) => Math.max(furthest, to));
  }

  /** Opens a step at its top. A date that can't be read is dealt with first. */
  function goTo(key: string) {
    if (hasUnreadableDate()) return;
    open(CHART_STEPS.findIndex((s) => s.key === key));
    requestAnimationFrame(() => {
      stepRef.current?.focus({ preventScroll: true });
      document.getElementById("rc-steps")?.scrollIntoView({ block: "nearest" });
    });
  }

  function goNext() {
    if (check(Object.keys(problems[step.key])) && next) goTo(next.key);
  }

  function requestSave() {
    setError("");
    if (hasUnreadableDate()) return;
    // The first step with something wrong opens, so its fields can be marked.
    const wrong = CHART_STEPS.findIndex(
      (s) => Object.keys(problems[s.key]).length > 0,
    );
    if (wrong !== -1) open(wrong);
    if (check()) void save();
  }

  async function save() {
    if (!activeCompany) return;
    try {
      setSaving(true);
      const input = form.toInput();
      const saved = chart
        ? await updateRunningChart(activeCompany, chart.id, input)
        : await createRunningChart(activeCompany, input, draft);
      leavePage(router, `/running-charts/${saved.id}`);
      notifySuccess(
        `Running chart ${chart ? "saved" : "created"} · ${formatSequence(input.serialNo as number)}`,
      );
    } catch (saveError) {
      console.error("Failed to save running chart", saveError);
      setError(
        saveError instanceof ApiError
          ? saveError.message
          : "Failed to save the running chart.",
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
      await saveTripRecordDraft(
        activeCompany,
        { kind: "chart", data: form.toDraft(index, reached) },
        draft,
      );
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

  const back = chart
    ? {
        href: `/running-charts/${chart.id}`,
        label: `Running chart ${formatSequence(chart.serialNo)}`,
      }
    : origin;
  const props = { form, problem };

  return (
    <div className="page">
      <PageHeader
        back={back}
        eyebrow={`Trip record · ${vehicle?.name ?? "Running chart"}`}
        lead={isEditing ? "Edit" : draft ? "Draft" : "New"}
        title="running chart."
        description={
          form.serialNo ? `Serial ${form.serialNo}` : "Not numbered yet"
        }
      />

      <div id="rc-steps" data-plain>
        <StepBar
          label="Running chart steps"
          current={step.key}
          onSelect={goTo}
          steps={CHART_STEPS.map((s, i) => ({
            key: s.key,
            label: s.label,
            open: i <= reached,
            done: !isEditing && i < reached,
            problem: marked(s.key),
          }))}
        />
      </div>

      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't be focused when a step opens */}
      <div
        ref={stepRef}
        data-plain
        className="stack outline-none"
        role="group"
        aria-label={step.label}
        tabIndex={-1}
      >
        {step.key === "details" ? <DetailsStep {...props} /> : null}
        {step.key === "trips" ? <TripsStep {...props} /> : null}
        {step.key === "fuel" ? <FuelStep {...props} /> : null}
        {step.key === "cash" ? <CashStep {...props} /> : null}
        {step.key === "review" ? <ReviewStep {...props} goTo={goTo} /> : null}
      </div>

      <div className="sticky bottom-4 z-10 mt-auto flex flex-col gap-3 px-4 py-3 shadow-card sm:flex-row sm:items-center sm:justify-between md:px-6">
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : count > 0 ? (
          <ProblemCount count={count} />
        ) : (
          <p className="font-mono text-xs tabular-nums text-muted-foreground">
            {form.trips.length} {form.trips.length === 1 ? "trip" : "trips"} ·{" "}
            {formatNumber(totals.totalDistance, 0)} km · LKR{" "}
            {formatMoney(totals.totalExpenses)}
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
          {index > 0 ? (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => goTo(CHART_STEPS[index - 1].key)}
            >
              Back
            </Button>
          ) : null}
          {next ? (
            <Button
              type="button"
              variant={isEditing ? "outline" : "default"}
              disabled={saving}
              onClick={goNext}
            >
              <span>
                Next<span className="max-sm:sr-only">: {next.label}</span>
              </span>
            </Button>
          ) : null}
          {isEditing || !next ? (
            <Button type="button" disabled={saving} onClick={requestSave}>
              {saving
                ? "Saving…"
                : isEditing
                  ? "Save changes"
                  : "Create running chart"}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
