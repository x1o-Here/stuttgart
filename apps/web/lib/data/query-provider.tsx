"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { onAuthStateChanged } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase/firebase-client";
import { onDataChanged } from "./live";

/**
 * Shared TanStack Query cache. Data is considered fresh for 30s and is
 * refetched when the window regains focus, which replaces most of what the
 * Firestore onSnapshot listeners did. Any write through the API
 * (dataChanged()) refreshes everything that's on screen. The cache is emptied
 * when the signed-in user changes: what one person may see or do must never be
 * shown to the next person on the same computer.
 */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: true,
            retry: 1,
          },
        },
      }),
  );
  useEffect(
    () => onDataChanged(() => void client.invalidateQueries()),
    [client],
  );
  useEffect(() => {
    let current: string | null | undefined;
    return onAuthStateChanged(auth, (user) => {
      const next = user?.uid ?? null;
      if (current !== undefined && current !== next) client.clear();
      current = next;
    });
  }, [client]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
