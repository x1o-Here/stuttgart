"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { onLiveCollection } from "@/lib/data/live";
import { toDate } from "@/lib/helpers/to-date";
import type { SparePart, SparePartStatus } from "@/lib/inventory/spare-parts";

/** Live list of the active company's spare parts (deleted ones excluded). */
export function useSpareParts() {
  const { activeCompany } = useAuth();
  const [parts, setParts] = useState<SparePart[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!activeCompany) {
      setParts([]);
      setLoading(true);
      return;
    }
    setLoading(true);
    setFailed(false);
    return onLiveCollection(
      "inventory",
      ["companies", activeCompany, "spareParts"],
      (snapshot) => {
        setParts(
          snapshot.docs
            .filter((d) => d.data().entityStatus !== false)
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                partId: (data.partId as string) ?? "",
                partIdKey: (data.partIdKey as string) ?? "",
                description: (data.description as string) ?? "",
                status: (data.status as SparePartStatus) ?? "in_stock",
                vehicleId: (data.vehicleId as string | null) ?? null,
                assignedAt: toDate(data.assignedAt),
                createdAt: toDate(data.createdAt),
              };
            }),
        );
        setLoading(false);
      },
      (err) => {
        console.error("Failed to load spare parts:", err);
        setFailed(true);
      },
      // Single-field order only (no composite index); deleted rows are filtered below.
      { orderBy: "createdAt", direction: "desc" },
    );
  }, [activeCompany]);

  return {
    parts,
    loading: loading && !failed,
    /** Nothing could be loaded (a failed refresh keeps the old data). */
    error: loading && failed,
  };
}
