"use client";

import { ArrowRight, ClipboardList, Route } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { useOrigin } from "@/hooks/use-origin";
import { useLookupStore } from "@/stores/use-lookup-store";

const KINDS = [
  {
    href: "/running-charts/new",
    icon: ClipboardList,
    title: "Running chart",
    description: "One vehicle’s trips, with fuel and the driver’s cash.",
  },
  {
    href: "/trip-series/new",
    icon: Route,
    title: "Trip series",
    description: "Just trips, for one or more vehicles.",
  },
];

function ChooseKind() {
  const back = useOrigin();
  const vehicleId = useSearchParams().get("vehicle");
  const vehicle = useLookupStore((s) => s.vehicles).find(
    (v) => v.id === vehicleId,
  );
  const query = vehicleId ? `?vehicle=${encodeURIComponent(vehicleId)}` : "";
  return (
    <div className="page">
      <PageHeader
        back={back}
        eyebrow={`Documents · ${vehicle?.name ?? "Trip record"}`}
        lead="New"
        title="trip record."
        description="What do you want to record?"
      />
      <ul className="grid gap-4 md:grid-cols-2">
        {KINDS.map(({ href, icon: Icon, title, description }) => (
          <li key={href}>
            <Link
              href={`${href}${query}`}
              className="group flex h-full flex-col gap-8 rounded-lg border bg-card p-6 outline-none transition-colors hover:border-foreground/30 hover:bg-surface-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="flex items-start justify-between text-muted-foreground">
                <Icon className="size-5" />
                <ArrowRight className="size-5 transition-colors group-hover:text-foreground" />
              </span>
              <span className="flex flex-col gap-1">
                <span className="heading text-2xl">{title}</span>
                <span className="text-sm text-muted-foreground">
                  {description}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function NewTripRecordPage() {
  return (
    <div className="contents">
      <Suspense>
        <ChooseKind />
      </Suspense>
    </div>
  );
}
