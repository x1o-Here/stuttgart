"use client";

import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { usesApi } from "@/lib/data/flags";
import { ledgerApi } from "@/lib/data/ledger/api";
import { onLiveCollection, poll } from "@/lib/data/live";
import { db } from "@/lib/firebase/firebase-client";
import { toDate } from "@/lib/helpers/to-date";
import {
  type TransactionSource,
  transactionSource,
} from "@/lib/helpers/transaction-source";

export type Transaction = {
  id: string;
  date: Date;
  description: string;
  amount: number;
  type: "debit" | "credit";
  department: string;
  vehicle: string;
  voucher: number;
  createdAt?: Date;
  tags?: string[];
  runningBalance?: number;
  /** Set when a document (invoice, payment, running chart) made the entry. */
  source?: TransactionSource;
};

export type Account = {
  id: string;
  name: string;
  accountType?: string;
  balance: number;
  transactions: Transaction[];
  createdAt?: Date;
  initialBalance: number;
  /** Set on system accounts that belong to a client or supplier. */
  clientId?: string;
  supplierId?: string;
  /** Set on a vehicle's own account, "Vehicle (<number>)". */
  vehicleId?: string;
  /** Set on an employee's own account, "EMP_<name>". */
  employeeId?: string;
};

function mapTransactionDoc(tx: {
  id: string;
  data: () => Record<string, unknown>;
}): Transaction {
  // biome-ignore lint/suspicious/noExplicitAny: untyped Firestore-shaped document; each field is checked below
  const t = tx.data() as Record<string, any>;
  return {
    id: tx.id,
    description: t.description || "",
    department: t.department || "",
    vehicle: t.vehicle || "",
    voucher: t.voucherNo || 0,
    amount: t.amount || 0,
    type: t.type,
    tags: t.tags || [],
    date: toDate(t.date) || new Date(),
    createdAt: toDate(t.createdAt),
    source: transactionSource(t),
  };
}

/** Accounts collection only — no transaction subcollection listeners. */
export function useAccountsMeta() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const { activeCompany } = useAuth();

  useEffect(() => {
    if (!activeCompany) {
      setAccounts([]);
      setLoading(true);
      return;
    }

    setAccounts([]);
    setLoading(true);
    setFailed(false);

    const unsubscribe = onLiveCollection(
      "ledger",
      ["companies", activeCompany, "accounts"],
      (snapshot) => {
        const next: Account[] = snapshot.docs.map((docSnap) => {
          // biome-ignore lint/suspicious/noExplicitAny: untyped Firestore-shaped document; each field is checked below
          const data = docSnap.data() as Record<string, any>;
          return {
            id: docSnap.id,
            name: data.name || "Unnamed Account",
            accountType: data.accountType,
            balance: data.balance || 0,
            transactions: [],
            initialBalance: data.initialBalance || 0,
            createdAt: toDate(data.createdAt),
            clientId: data.clientId,
            supplierId: data.supplierId,
            vehicleId: data.vehicleId,
            employeeId: data.employeeId,
          };
        });
        setAccounts(next);
        setLoading(false);
      },
      (err) => {
        console.error("Failed to fetch accounts:", err);
        setFailed(true);
      },
      { orderBy: "createdAt", direction: "desc" },
    );

    return unsubscribe;
  }, [activeCompany]);

  return {
    accounts,
    loading: loading && !failed,
    /** Nothing could be loaded (a failed refresh keeps the old data). */
    error: loading && failed,
    activeCompany,
  };
}

/**
 * Live transaction listeners for the given account ids.
 * Pass a single id for account detail, or all meta account ids for home/reports.
 */
export function useAccountTransactionsMap(
  companyId: string | undefined,
  accountIds: string[],
) {
  const [txByAccount, setTxByAccount] = useState<Record<string, Transaction[]>>(
    {},
  );
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const unsubsRef = useRef<Record<string, () => void>>({});
  const accountIdsKey = accountIds.slice().sort().join(",");

  // biome-ignore lint/correctness/useExhaustiveDependencies: accountIdsKey captures the id set
  useEffect(() => {
    if (!companyId || accountIds.length === 0) {
      for (const stop of Object.values(unsubsRef.current)) stop();
      unsubsRef.current = {};
      setTxByAccount({});
      setLoading(false);
      return;
    }

    setLoading(true);
    setFailed(false);

    if (usesApi("ledger")) {
      // API mode: every requested account's entries in one call, re-read on changes.
      return poll(
        async () => {
          const byAccount = await ledgerApi.ledger(companyId, accountIds);
          setTxByAccount(
            Object.fromEntries(
              Object.entries(byAccount).map(([id, docs]) => [
                id,
                docs.map((d) =>
                  mapTransactionDoc({ id: d.id, data: () => d.data }),
                ),
              ]),
            ),
          );
          setLoading(false);
        },
        (err) => {
          console.error("Failed to fetch transactions:", err);
          setFailed(true);
        },
      );
    }

    const wanted = new Set(accountIds);

    // Tear down listeners for accounts no longer needed
    for (const id of Object.keys(unsubsRef.current)) {
      if (!wanted.has(id)) {
        unsubsRef.current[id]();
        delete unsubsRef.current[id];
        setTxByAccount((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    }

    let pendingFirst = accountIds.filter((id) => !unsubsRef.current[id]).length;
    if (pendingFirst === 0) {
      setLoading(false);
    }

    for (const id of accountIds) {
      if (unsubsRef.current[id]) continue;

      const txQuery = query(
        collection(db, "companies", companyId, "accounts", id, "transactions"),
        orderBy("date", "desc"),
      );

      unsubsRef.current[id] = onSnapshot(
        txQuery,
        (txSnap) => {
          const transactions = txSnap.docs.map((docSnap) =>
            mapTransactionDoc(docSnap),
          );
          setTxByAccount((prev) => ({ ...prev, [id]: transactions }));
          if (pendingFirst > 0) {
            pendingFirst -= 1;
            if (pendingFirst === 0) setLoading(false);
          }
        },
        (err) => {
          console.error(`Failed to fetch transactions for ${id}:`, err);
          setFailed(true);
        },
      );
    }

    return () => {
      for (const stop of Object.values(unsubsRef.current)) stop();
      unsubsRef.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- accountIdsKey captures id set
  }, [companyId, accountIdsKey]);

  return {
    txByAccount,
    loading: loading && !failed,
    error: loading && failed,
  };
}

export function mergeAccountsWithTransactions(
  accounts: Account[],
  txByAccount: Record<string, Transaction[]>,
): Account[] {
  return accounts.map((account) => ({
    ...account,
    transactions: txByAccount[account.id] ?? account.transactions,
  }));
}

/** @deprecated Prefer useAccountsMeta + AccountsLedgerProvider. */
export function useAccounts() {
  return useAccountsMeta();
}
