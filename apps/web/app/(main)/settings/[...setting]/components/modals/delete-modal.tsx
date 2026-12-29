"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import ConfirmationDialog from "@/components/custom/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { errorMessage } from "@/lib/helpers/error-message";
import { notifySuccess } from "@/lib/helpers/notify";
import { releaseAllForVehicle } from "@/lib/inventory/spare-parts";
import { type CollectionKey, useLookupStore } from "@/stores/use-lookup-store";

interface DeleteModalProps {
  entityLabel: string;
  itemId: string;
  itemName: string;
  onDeleted?: () => void;
  /** "icon" for table rows (default), "button" for page headers. */
  triggerVariant?: "icon" | "button";
}

export default function DeleteModal({
  entityLabel,
  itemId,
  itemName,
  onDeleted,
  triggerVariant = "icon",
}: DeleteModalProps) {
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");
  const { user, activeCompany } = useAuth();
  const deleteItem = useLookupStore((s) => s.deleteItem);

  const label = entityLabel.toLowerCase();
  const collectionKey: CollectionKey =
    label === "vehicle"
      ? "vehicles"
      : label === "account type"
        ? "account-types"
        : label === "supplier type"
          ? "supplier-types"
          : label === "employee role"
            ? "employee-roles"
            : "departments";

  const handleDelete = async () => {
    if (!activeCompany || !user) return;
    try {
      setIsDeleting(true);
      setError("");
      if (collectionKey === "vehicles") {
        // No part may point at a deleted vehicle: return fitted parts first.
        await releaseAllForVehicle(activeCompany, user.uid, {
          id: itemId,
          name: itemName,
        });
      }
      await deleteItem(
        activeCompany,
        user.uid,
        collectionKey,
        itemId,
        itemName,
      );
      setOpen(false);
      onDeleted?.();
      notifySuccess(`${entityLabel} deleted · ${itemName}`);
    } catch (err) {
      console.error(`Failed to delete ${label}`, err);
      setError(
        errorMessage(err, `Couldn’t delete the ${label}. Please try again.`),
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <ConfirmationDialog
      open={open}
      onOpenChange={(next) => {
        if (isDeleting) return;
        setError("");
        setOpen(next);
      }}
      trigger={
        triggerVariant === "button" ? (
          <Button variant="outline">
            <Trash2 />
            Delete
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${itemName}`}
            className="text-muted-foreground hover:bg-danger-soft hover:text-destructive"
            onClick={(event) => event.stopPropagation()}
          >
            <Trash2 />
          </Button>
        )
      }
      eyebrow={`Delete ${label}`}
      lead="Delete"
      title={`${itemName}?`}
      description={`This ${label} is removed from your lists. Existing transactions keep the name they were recorded with.${
        collectionKey === "vehicles"
          ? " Any spare parts fitted to it return to stock."
          : ""
      } This can’t be undone.`}
      confirmLabel={isDeleting ? "Deleting…" : `Delete ${label}`}
      cancelLabel="Keep it"
      pending={isDeleting}
      keepOpen
      error={error}
      onConfirm={() => void handleDelete()}
    />
  );
}
