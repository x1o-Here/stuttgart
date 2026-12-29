import { redirect } from "next/navigation";

/** The cash memo list lives under Documents. */
export default function CashMemosPage() {
  redirect("/finances/cash-memos");
}
