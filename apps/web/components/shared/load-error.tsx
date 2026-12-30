"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import { dataChanged } from "@/lib/data/live";
import { cn } from "@/lib/utils";
import { useLookupStore } from "@/stores/use-lookup-store";

/** Re-reads everything on screen that comes from the server. */
function reloadEverything() {
  dataChanged();
  const { activeCompanyId, refreshFromApi } = useLookupStore.getState();
  if (activeCompanyId) void refreshFromApi(activeCompanyId);
}

/** The server answered that the record isn't there, unlike a failed load. */
export const isNotFound = (error: unknown) =>
  error instanceof ApiError && error.status === 404;

type LoadErrorProps = {
  /** What didn't load, as in "Couldn’t load clients." */
  what: string;
  /** Defaults to re-reading everything on screen. */
  onRetry?: () => void;
  /** Link shown on a page whose record didn't load. */
  back?: { href: string; label: string };
  /** block = in place of a table; page = whole page; inline = one row. */
  variant?: "block" | "page" | "inline";
  className?: string;
};

/**
 * Shown when data failed to load, so it's never mistaken for an empty list, a
 * zero total or a missing record.
 */
export function LoadError({
  what,
  onRetry = reloadEverything,
  back,
  variant = "block",
  className,
}: LoadErrorProps) {
  const [retrying, setRetrying] = useState(false);

  // On success this component is replaced, so only the failed case ends here.
  useEffect(() => {
    if (!retrying) return;
    const timer = window.setTimeout(() => setRetrying(false), 1500);
    return () => window.clearTimeout(timer);
  }, [retrying]);

  const button = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={retrying}
      onClick={() => {
        setRetrying(true);
        onRetry();
      }}
    >
      <RotateCw className={cn(retrying && "animate-spin")} />
      {retrying ? "Trying…" : "Try again"}
    </Button>
  );

  if (variant === "inline") {
    return (
      <div
        role="alert"
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-destructive",
          className,
        )}
      >
        <span>Couldn’t load {what}.</span>
        {button}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 p-6 text-center font-sans",
        variant === "page" ? "h-full" : "py-16",
        className,
      )}
    >
      <TriangleAlert className="size-5 text-destructive" />
      <div className="flex flex-col gap-1">
        <p className="font-medium text-foreground">Couldn’t load {what}.</p>
        <p className="text-sm text-muted-foreground">
          Nothing was lost. Check your connection and try again.
        </p>
      </div>
      {button}
      {back && (
        <Link
          href={back.href}
          className="font-mono text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Back to {back.label}
        </Link>
      )}
    </div>
  );
}
