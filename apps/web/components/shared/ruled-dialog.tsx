import type * as React from "react";
import { FormError } from "@/components/shared/form-error";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Classes for a DialogContent that hosts ruled header / sections / footer. */
export const ruledDialogContentClass =
  "max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-2xl";

type RuledDialogHeaderProps = {
  /** Mono label above the title, e.g. "New entry · Ledger". */
  eyebrow: React.ReactNode;
  /** Muted lead phrase of the two-tone title. */
  lead?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
};

export function RuledDialogHeader({
  eyebrow,
  lead,
  title,
  description,
}: RuledDialogHeaderProps) {
  return (
    <DialogHeader className="gap-3 border-b px-6 pt-6 pb-5 text-left">
      <span className="eyebrow">{eyebrow}</span>
      <DialogTitle className="heading text-2xl font-normal">
        {lead && <span className="text-muted-foreground">{lead}</span>} {title}
      </DialogTitle>
      {description && <DialogDescription>{description}</DialogDescription>}
    </DialogHeader>
  );
}

const STEP = /^(\d{2}) \/ (.+)$/;

/**
 * Section caption. Text written as "01 / Details" is a step of a form: the
 * number becomes a small marker, followed by the name and a dotted rail.
 */
export function SectionLabel({ children }: { children: React.ReactNode }) {
  const step = typeof children === "string" ? children.match(STEP) : null;
  if (!step) {
    return <span className="text-sm font-medium">{children}</span>;
  }
  return (
    <span className="flex w-full items-center gap-2.5">
      <span className="flex h-5 min-w-6 items-center justify-center rounded-sm border border-input px-1 font-mono text-[10px] tabular-nums text-muted-foreground">
        {step[1]}
      </span>
      <span className="shrink-0 text-sm font-medium">{step[2]}</span>
      <span aria-hidden="true" className="rule-dots min-w-4 flex-1" />
    </span>
  );
}

type RuledDialogSectionProps = {
  /** Numbered caption, e.g. "01 / Details". */
  label: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

export function RuledDialogSection({
  label,
  className,
  children,
}: RuledDialogSectionProps) {
  return (
    <section
      className={cn(
        "grid gap-4 border-b px-6 py-5 last:border-b-0 sm:grid-cols-2",
        className,
      )}
    >
      <div className="sm:col-span-2">
        <SectionLabel>{label}</SectionLabel>
      </div>
      {children}
    </section>
  );
}

const scrollIntoView = (element: HTMLElement | null) =>
  element?.scrollIntoView({ block: "nearest" });

type RuledDialogFooterProps = {
  /** Mono summary shown on the left, e.g. the amount being recorded. */
  summary?: React.ReactNode;
  /** Why saving failed, shown in full above the buttons. */
  error?: string | null;
  children: React.ReactNode;
};

export function RuledDialogFooter({
  summary,
  error,
  children,
}: RuledDialogFooterProps) {
  const footer = (
    <DialogFooter className="min-w-0 flex-col gap-3 border-t bg-surface-muted px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0 truncate font-mono text-xs tabular-nums text-muted-foreground">
        {summary}
      </p>
      <div className="flex gap-2 sm:shrink-0">{children}</div>
    </DialogFooter>
  );
  if (!error) return footer;
  return (
    // In a tall dialog, keep the message and the buttons in view together.
    <div ref={scrollIntoView} className="min-w-0">
      <div className="border-t px-6 py-4">
        <FormError message={error} />
      </div>
      {footer}
    </div>
  );
}
