/**
 * Changing paid invoices (API only): a general user asks, an admin or manager
 * answers on the Notifications page, and an approval opens the invoice to the
 * user who asked for a limited time.
 */
import type {
  InvoiceChangeAccessDto,
  InvoiceChangeDecision,
  InvoiceChangeRequestDto,
  NotificationsDto,
} from "@stuttgart/shared/schemas/invoice-changes";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import { api } from "@/lib/api-client";
import { isTechnician } from "@/lib/auth/roles";
import { usesApi } from "../flags";
import { dataChanged } from "../live";

export type {
  InvoiceChangeAccessDto,
  InvoiceChangeRequestDto,
} from "@stuttgart/shared/schemas/invoice-changes";

/** Requests and answers arrive from other people, so look regularly. */
const REFRESH_MS = 30_000;

/** Whether the signed-in user may change this paid invoice, and their latest request. */
export function useInvoiceChangeAccess(
  companyId: string,
  invoiceId: string | undefined,
  paid: boolean,
) {
  return useQuery({
    queryKey: ["invoice-change-access", companyId, invoiceId],
    queryFn: async () => {
      const { data } = await api.get<InvoiceChangeAccessDto>(
        `/companies/${companyId}/invoices/${invoiceId}/change-access`,
      );
      return data;
    },
    enabled: paid && !!companyId && !!invoiceId,
    refetchInterval: REFRESH_MS,
  });
}

export async function requestInvoiceChange(
  companyId: string,
  invoiceId: string,
  reason: string,
) {
  await api.post(
    `/companies/${companyId}/invoices/${invoiceId}/change-requests`,
    { reason },
  );
  dataChanged();
}

export async function decideInvoiceChange(
  request: InvoiceChangeRequestDto,
  decision: InvoiceChangeDecision,
) {
  await api.post(
    `/companies/${request.companyId}/invoice-change-requests/${request.id}/decide`,
    decision,
  );
  dataChanged();
}

/** Every notification of the signed-in user, across their companies. */
export function useNotifications() {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: ["notifications", user?.uid],
    queryFn: async () =>
      (await api.get<NotificationsDto>("/notifications")).data,
    enabled: !!user && !!role && !isTechnician(role) && usesApi("ledger"),
    refetchInterval: REFRESH_MS,
  });
}

export async function markNotificationsSeen() {
  await api.post("/notifications/seen");
}
