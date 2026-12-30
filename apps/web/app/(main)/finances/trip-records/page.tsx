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
import { useSavedState } from "@/hooks/use-saved-state";
import { type TripRecordRow, useTripRecords } from "@/lib/data/trip-series";
import { dateSearchText } from "@/lib/helpers/format-date";
import { TripRecordsTable } from "../../trip-records/components/records-table";
import {
  FinanceSection,
  type FinanceSort,
  matchesSearch,
  useFinanceSort,
} from "../components/finance-section";

const STATUSES = [
  { value: "unfinished", label: "Draft" },
  ...(["draft", "partial", "complete"] as const).map((value) => ({
    value,
    label: CHART_STATUS_LABEL[value],
  })),
];
const STATUS_FILTERS = ["all", ...STATUSES.map((item) => item.value)];

const KINDS = ["all", "chart", "series"] as const;
const KIND_TABS = {
  all: "All",
  chart: "Running charts",
  series: "Trip series",
};
const NOTHING_YET = {
  all: "No trip records yet.",
  chart: "No running charts yet.",
  series: "No trip series yet.",
};

const byDate = (a: TripRecordRow, b: TripRecordRow) =>
  a.date.localeCompare(b.date);
const bySerial = (a: TripRecordRow, b: TripRecordRow) =>
  (a.serialNo ?? 0) - (b.serialNo ?? 0);
const SORTS: readonly FinanceSort<TripRecordRow>[] = [
  { label: "Newest first", column: "date", direction: "desc", compare: byDate },
  { label: "Oldest first", column: "date", direction: "asc", compare: byDate },
  {
    label: "Serial, high to low",
    column: "serial",
    direction: "desc",
    compare: bySerial,
  },
  {
    label: "Serial, low to high",
    column: "serial",
    direction: "asc",
    compare: bySerial,
  },
];

export default function FinanceTripRecordsPage() {
  const { activeCompany } = useAuth();
  const { data, isLoading, error } = useTripRecords(activeCompany ?? "");
  const all = data ?? [];
  const [search, setSearch] = useState("");
  const [status, setStatus] = useSavedState(
    "trip-records.status",
    "all",
    STATUS_FILTERS,
  );
  const [kind, setKind] = useSavedState<(typeof KINDS)[number]>(
    "trip-records.kind",
    "all",
    KINDS,
  );
  const { sort, sortRows } = useFinanceSort("trip-records.sort", SORTS);
  const matching = all.filter(
    (item) =>
      (status === "all" || item.status === status) &&
      matchesSearch(search, [
        item.serialNo === null
          ? TRIP_RECORD_KIND_LABEL[item.kind]
          : tripRecordLabel(item.kind, item.serialNo),
        ...item.vehicleNames,
        ...item.driverNames,
        dateSearchText(item.date),
      ]),
  );
  const ofKind = (value: (typeof KINDS)[number]) =>
    value === "all" ? matching : matching.filter((item) => item.kind === value);
  const shown = ofKind(kind);
  // Drafts stay on top, last saved first, whatever the sort.
  const records = [
    ...shown.filter((item) => item.status === "unfinished"),
    ...sortRows(shown.filter((item) => item.status !== "unfinished")),
  ];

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
        tabs: {
          label: "Kind of trip record",
          value: kind,
          onChange: (value) => setKind(value as typeof kind),
          options: KINDS.map((value) => ({
            value,
            label: KIND_TABS[value],
            count: ofKind(value).length,
          })),
        },
        sort,
        total: all.length,
      }}
      empty={NOTHING_YET[kind]}
      action={
        <Button asChild size="sm" variant="outline">
          <Link href="/trip-records/new">
            <Plus />
            New trip record
          </Link>
        </Button>
      }
    >
      <TripRecordsTable
        records={records}
        kind={kind === "all" ? undefined : kind}
      />
    </FinanceSection>
  );
}
