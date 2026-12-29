/** Company-wide client invoice list (API only), for the Documents page. */
import type { InvoiceSummaryDto } from "@stuttgart/shared/schemas/ledger";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export type { InvoiceSummaryDto } from "@stuttgart/shared/schemas/ledger";

/** Every live client invoice, newest first. `data` is undefined while loading. */
export function useCompanyInvoices(companyId: string) {
  return useQuery({
    queryKey: ["invoices", companyId, "all"],
    queryFn: async () => {
      const { data } = await api.get<InvoiceSummaryDto[]>(
        `/companies/${companyId}/invoices`,
      );
      return data;
    },
    enabled: !!companyId,
  });
}
