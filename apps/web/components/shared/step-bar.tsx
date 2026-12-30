import { Check } from "lucide-react";
import { Fragment } from "react";
import { cn } from "@/lib/utils";

export type Step = {
  key: string;
  label: string;
  /** Can be opened from the bar. */
  open: boolean;
  /** Filled in and left behind; shows a tick. */
  done?: boolean;
  /** Has a field marked in red. */
  problem?: boolean;
};

/**
 * Steps of a long form, joined by dotted rails. Phones get one line,
 * "Step 2 of 5 · Trips", with the same numbered buttons above it.
 */
export function StepBar({
  steps,
  current,
  onSelect,
  label,
}: {
  steps: Step[];
  current: string;
  onSelect: (key: string) => void;
  /** Names the bar for screen readers, e.g. "Running chart steps". */
  label: string;
}) {
  const index = steps.findIndex((step) => step.key === current);
  return (
    <nav aria-label={label} className="flex shrink-0 flex-col gap-2">
      <ol className="flex items-center gap-2 md:gap-3">
        {steps.map((step, i) => {
          const active = step.key === current;
          return (
            <Fragment key={step.key}>
              {i > 0 ? (
                <li aria-hidden="true" className="rule-dots min-w-2 flex-1" />
              ) : null}
              <li className="shrink-0">
                <button
                  type="button"
                  aria-current={active ? "step" : undefined}
                  disabled={!step.open}
                  onClick={() => onSelect(step.key)}
                  className={cn(
                    "flex h-8 items-center gap-2 rounded-md px-1 text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    active
                      ? "font-medium text-foreground"
                      : "text-muted-foreground enabled:hover:text-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 min-w-6 items-center justify-center rounded-sm border px-1 font-mono text-[11px] tabular-nums [&_svg]:size-3.5",
                      step.problem
                        ? "border-destructive bg-danger-soft text-destructive"
                        : active
                          ? "border-foreground bg-foreground text-background"
                          : "border-input",
                    )}
                  >
                    {step.problem ? (
                      "!"
                    ) : step.done && !active ? (
                      <Check />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className="sr-only md:not-sr-only">{step.label}</span>
                  {step.problem ? (
                    <span className="sr-only">needs fixing</span>
                  ) : null}
                </button>
              </li>
            </Fragment>
          );
        })}
      </ol>
      <p aria-hidden="true" className="text-sm md:hidden">
        <span className="text-muted-foreground">
          Step {index + 1} of {steps.length} ·
        </span>{" "}
        <span className="font-medium">{steps[index]?.label}</span>
      </p>
    </nav>
  );
}
