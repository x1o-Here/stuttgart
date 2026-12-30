"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useTripRecords } from "@/lib/data/trip-series";

/** Why a vehicle has nothing to bill, and the way to add a trip for it. */
export function NoTripsLeft({ vehicleId }: { vehicleId: string }) {
  const { activeCompany } = useAuth();
  // A copy loaded moments ago may predate the trip that was just billed.
  const queries = useQueryClient();
  useEffect(() => {
    for (const key of ["running-charts", "trip-series", "trip-record-drafts"]) {
      void queries.invalidateQueries({ queryKey: [key, activeCompany] });
    }
  }, [queries, activeCompany]);
  const { data: records } = useTripRecords(activeCompany ?? "", vehicleId);
  const drafts = records?.filter((r) => r.status === "unfinished").length ?? 0;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-4 text-sm text-muted-foreground md:px-6">
      <p>
        This vehicle has no trips left to bill.{" "}
        {!records
          ? null
          : records.length > drafts
            ? "All its recorded trips are on cash memos."
            : drafts > 0
              ? "Its trips are only in drafts. Finish a draft to bill them."
              : "No trips are recorded for it yet."}
      </p>
      {/* In a new tab, so what's typed in the memo stays. */}
      <Button asChild variant="outline" size="sm">
        <Link
          href={`/trip-records/new?vehicle=${encodeURIComponent(vehicleId)}`}
          target="_blank"
        >
          New trip record
          <ExternalLink />
          <span className="sr-only">(opens in a new tab)</span>
        </Link>
      </Button>
    </div>
  );
}
