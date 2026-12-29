"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { LoadError } from "@/components/shared/load-error";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { TableCaption } from "@/components/shared/ruled-table";
import { useAuth } from "@/contexts/auth-context";
import { isUserAdmin } from "@/lib/auth/roles";
import {
  markNotificationsSeen,
  useNotifications,
} from "@/lib/data/invoice-changes";
import { NotificationRow } from "./components/notification-row";

/** Requests to change paid invoices: managers answer them, others see the answers. */
export default function NotificationsPage() {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const { data, isError } = useNotifications();
  const approver = isUserAdmin(role);
  const items = data?.items ?? [];
  const waiting = items.filter((item) => item.status === "pending");
  const answered = items.filter((item) => item.status !== "pending");

  // The answers are on screen now, so they stop counting as new.
  const latest = answered[0]?.id;
  useEffect(() => {
    if (!latest) return;
    markNotificationsSeen()
      .then(() =>
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      )
      .catch((error) =>
        console.error("Failed to mark notifications as seen", error),
      );
  }, [latest, queryClient]);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Overview"
        title="Notifications"
        description={
          approver
            ? "Requests to change paid invoices"
            : "Answers to your requests to change paid invoices"
        }
      />
      {data === undefined ? (
        isError ? (
          <LoadError what="your notifications" />
        ) : (
          <div className="p-4">
            <LoadingState
              message="Loading notifications..."
              variant="skeleton"
              rows={4}
            />
          </div>
        )
      ) : items.length === 0 ? (
        <section className="px-5 py-8 text-sm text-muted-foreground">
          {approver
            ? "Nothing yet. When someone asks to change a paid invoice, the request appears here."
            : "Nothing yet. To change a paid invoice, open it and choose “Ask to change it”. The answer appears here."}
        </section>
      ) : (
        <>
          {waiting.length > 0 ? (
            <section className="flex flex-col">
              <div className="px-5 py-3">
                <TableCaption
                  label={
                    approver ? "Waiting for an answer" : "Waiting for a manager"
                  }
                  count={waiting.length}
                />
              </div>
              <ul className="divide-y border-t">
                {waiting.map((item) => (
                  <NotificationRow
                    key={item.id}
                    request={item}
                    canAnswer={approver}
                  />
                ))}
              </ul>
            </section>
          ) : null}
          {answered.length > 0 ? (
            <section className="flex flex-col">
              <div className="px-5 py-3">
                <TableCaption label="Answered" count={answered.length} />
              </div>
              <ul className="divide-y border-t">
                {answered.map((item) => (
                  <NotificationRow
                    key={item.id}
                    request={item}
                    canAnswer={false}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
