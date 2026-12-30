"use client";

import { useEffect, useMemo, useState } from "react";
import {
  type InvoicePayment,
  mapInvoicePayment,
} from "@/app/(main)/clients/[id]/invoice-model";
import { useAuth } from "@/contexts/auth-context";
import { onLiveCollection, onLiveDoc } from "@/lib/data/live";
import {
  mapSupplierDoc,
  mapSupplierInvoice,
  type Supplier,
  type SupplierInvoice,
} from "@/lib/suppliers/supplier-model";

/** All active suppliers of the company, newest first. */
export function useSuppliers() {
  const { activeCompany } = useAuth();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!activeCompany) return;
    setLoading(true);
    setFailed(false);
    return onLiveCollection(
      "ledger",
      ["companies", activeCompany, "suppliers"],
      (snapshot) => {
        setSuppliers(
          snapshot.docs
            .filter((d) => d.data().entityStatus !== false)
            .map((d) => mapSupplierDoc(d.id, d.data())),
        );
        setLoading(false);
      },
      (error) => {
        console.error("Failed to load suppliers:", error);
        setFailed(true);
      },
      { orderBy: "createdAt", direction: "desc" },
    );
  }, [activeCompany]);

  return {
    suppliers,
    loading: loading && !failed,
    /** Nothing could be loaded (a failed refresh keeps the old data). */
    error: loading && failed,
  };
}

export function useSupplier(supplierId: string | undefined) {
  const { activeCompany } = useAuth();
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!activeCompany || !supplierId) return;
    setLoading(true);
    setFailed(false);
    return onLiveDoc(
      "ledger",
      ["companies", activeCompany, "suppliers", supplierId],
      (snap) => {
        setSupplier(
          snap.exists() && snap.data().entityStatus !== false
            ? mapSupplierDoc(snap.id, snap.data())
            : null,
        );
        setLoading(false);
      },
      (error) => {
        console.error("Failed to load supplier:", error);
        setFailed(true);
      },
    );
  }, [activeCompany, supplierId]);

  return {
    supplier,
    loading: loading && !failed,
    /** Nothing could be loaded (a failed refresh keeps the old data). */
    error: loading && failed,
  };
}

/** Active invoices of one supplier, newest first. */
export function useSupplierInvoices(supplierId: string | undefined) {
  const { activeCompany } = useAuth();
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!activeCompany || !supplierId) return;
    setLoading(true);
    setFailed(false);
    return onLiveCollection(
      "ledger",
      ["companies", activeCompany, "suppliers", supplierId, "invoices"],
      (snapshot) => {
        setInvoices(
          snapshot.docs
            .filter((d) => d.data().entityStatus !== false)
            .map((d) => mapSupplierInvoice(supplierId, d.id, d.data())),
        );
        setLoading(false);
      },
      (error) => {
        console.error("Failed to load supplier invoices:", error);
        setFailed(true);
      },
      { orderBy: "date", direction: "desc" },
    );
  }, [activeCompany, supplierId]);

  return {
    invoices,
    loading: loading && !failed,
    /** Nothing could be loaded (a failed refresh keeps the old data). */
    error: loading && failed,
  };
}

export function useSupplierInvoice(
  supplierId: string | undefined,
  invoiceId: string | undefined,
) {
  const { activeCompany } = useAuth();
  const [invoice, setInvoice] = useState<SupplierInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!activeCompany || !supplierId || !invoiceId) return;
    setLoading(true);
    setFailed(false);
    return onLiveDoc(
      "ledger",
      [
        "companies",
        activeCompany,
        "suppliers",
        supplierId,
        "invoices",
        invoiceId,
      ],
      (snap) => {
        setInvoice(
          snap.exists() && snap.data().entityStatus !== false
            ? mapSupplierInvoice(supplierId, snap.id, snap.data())
            : null,
        );
        setLoading(false);
      },
      (error) => {
        console.error("Failed to load supplier invoice:", error);
        setFailed(true);
      },
    );
  }, [activeCompany, supplierId, invoiceId]);

  return {
    invoice,
    loading: loading && !failed,
    /** Nothing could be loaded (a failed refresh keeps the old data). */
    error: loading && failed,
  };
}

export function useSupplierPayments(
  supplierId: string | undefined,
  invoiceId: string | undefined,
) {
  const { activeCompany } = useAuth();
  const [payments, setPayments] = useState<InvoicePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!activeCompany || !supplierId || !invoiceId) return;
    setLoading(true);
    setFailed(false);
    return onLiveCollection(
      "ledger",
      [
        "companies",
        activeCompany,
        "suppliers",
        supplierId,
        "invoices",
        invoiceId,
        "payments",
      ],
      (snapshot) => {
        setPayments(
          snapshot.docs
            .filter((d) => d.data().entityStatus !== false)
            .map((d) => mapInvoicePayment(d.id, d.data())),
        );
        setLoading(false);
      },
      (error) => {
        console.error("Failed to load supplier payments:", error);
        setFailed(true);
      },
      { orderBy: "date", direction: "desc" },
    );
  }, [activeCompany, supplierId, invoiceId]);

  const paidAmount = useMemo(
    () => payments.reduce((sum, payment) => sum + payment.amount, 0),
    [payments],
  );

  return {
    payments,
    paidAmount,
    loading: loading && !failed,
    /** Nothing could be loaded (a failed refresh keeps the old data). */
    error: loading && failed,
  };
}

/**
 * Invoice totals per supplier (open count + outstanding), live. A supplier
 * missing from `stats` hasn't loaded; `error` is true when one of them failed.
 */
export function useSupplierInvoiceStats(supplierIds: string[]) {
  const { activeCompany } = useAuth();
  const [stats, setStats] = useState<
    Record<string, { openInvoices: number; outstanding: number }>
  >({});
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const key = supplierIds.join("|");

  useEffect(() => {
    setFailedIds([]);
    if (!activeCompany || !key) {
      setStats({});
      return;
    }
    const unsubs = key.split("|").map((supplierId) =>
      onLiveCollection(
        "ledger",
        ["companies", activeCompany, "suppliers", supplierId, "invoices"],
        (snapshot) => {
          let openInvoices = 0;
          let outstanding = 0;
          for (const d of snapshot.docs) {
            const data = d.data();
            if (data.entityStatus === false) continue;
            const amount = Number(data.outstandingAmount) || 0;
            if (amount > 0) {
              openInvoices += 1;
              outstanding += amount;
            }
          }
          setStats((current) => ({
            ...current,
            [supplierId]: {
              openInvoices,
              outstanding: Math.round(outstanding * 100) / 100,
            },
          }));
        },
        (error) => {
          console.error(`Failed to load invoices for ${supplierId}:`, error);
          setFailedIds((current) =>
            current.includes(supplierId) ? current : [...current, supplierId],
          );
        },
      ),
    );
    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [activeCompany, key]);

  return {
    stats,
    complete: supplierIds.every((id) => stats[id]),
    error: failedIds.some((id) => !stats[id]),
  };
}
