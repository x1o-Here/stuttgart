import { SectionLabel } from "@/components/shared/ruled-dialog";
import { TD, TH } from "../../running-charts/components/chart-format";

/** A titled panel on a trip record's page. */
export function RecordSection({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col">
      <div className="flex flex-wrap items-baseline justify-between gap-3 px-4 py-3 md:px-6">
        <SectionLabel>{label}</SectionLabel>
        {aside ? (
          <span className="font-mono text-xs text-muted-foreground">
            {aside}
          </span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** Read-only table of saved rows; `numeric` columns align right. */
export function RecordTable({
  head,
  rows,
  numeric = [],
  empty = "Nothing here.",
}: {
  head: string[];
  rows: React.ReactNode[][];
  numeric?: number[];
  empty?: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="border-t px-4 py-4 text-sm text-muted-foreground md:px-6">
        {empty}
      </p>
    );
  }
  const align = (i: number) =>
    numeric.includes(i) ? "text-right font-mono tabular-nums" : "";
  return (
    <div className="overflow-auto border-t">
      <table className="w-full min-w-max text-sm">
        <thead className="bg-surface-muted">
          <tr>
            {head.map((h, i) => (
              <th
                key={h}
                className={`${TH} ${numeric.includes(i) ? "text-right" : ""} last:pr-4 md:last:pr-6`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, r) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: read-only rows in saved order
            <tr key={r} className="border-b last:border-b-0">
              {cells.map((cell, i) => (
                <td
                  key={head[i]}
                  className={`${TD} py-2.5 ${align(i)} last:pr-4 md:last:pr-6`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
