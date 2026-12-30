import { redirect } from "next/navigation";

/** The list moved to trip records; old links and bookmarks still work. */
export default function FinanceRunningChartsPage() {
  redirect("/finances/trip-records");
}
