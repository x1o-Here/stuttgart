"use client";

import {
  CHART_STATUS_LABEL,
  TRIP_RECORD_KIND_LABEL,
  tripRecordLabel,
} from "@stuttgart/shared/running-charts/status";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useTripRecords } from "@/lib/data/trip-series";
import { dateSearchText } from "@/lib/helpers/format-date";
import { TripRecordsTable } from "../../trip-records/components/records-table";
import { FinanceSection, matchesSearch } from "../components/finance-section";

const STATUSES = [
  { value: "unfinished", label: "Draft" },
  ...(["draft", "partial", "complete"] as const).map((value) => ({
    value,
    label: CHART_STATUS_LABEL[value],
  })),
];
const TYPES = (["chart", "series"] as const).map((value) => ({
  value,
  label: TRIP_RECORD_KIND_LABEL[value],
}));

export default function FinanceTripRecordsPage() {
  const { activeCompany } = useAuth();
  const { data, isLoading, error } = useTripRecords(activeCompany ?? "");
  const all = data ?? [];
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const records = all.filter(
    (item) =>
      (status === "all" || item.status === status) &&
      (type === "all" || item.kind === type) &&
      matchesSearch(search, [
        item.serialNo === null
          ? TRIP_RECORD_KIND_LABEL[item.kind]
          : tripRecordLabel(item.kind, item.serialNo),
        ...item.vehicleNames,
        ...item.driverNames,
        dateSearchText(item.date),
      ]),
  );

  return (
    <FinanceSection
      label="Trip records"
      count={records.length}
      loading={isLoading}
      // A failed refresh keeps the list already on screen.
      error={data === undefined ? error : null}
      filter={{
        search,
        onSearch: setSearch,
        placeholder: "Search by serial, vehicle, driver or date",
        status,
        onStatus: setStatus,
        statuses: STATUSES,
        type: { value: type, onChange: setType, options: TYPES },
        total: all.length,
      }}
      empty="No trip records yet."
      action={
        <Button asChild size="sm" variant="outline">
          <Link href="/trip-records/new">
            <Plus />
            New trip record
          </Link>
        </Button>
      }
    >
      <TripRecordsTable records={records} />
    </FinanceSection>
  );
}
