import { Copy, Lock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Duplicate and remove, at the end of a form row. `label` names the row for
 * screen readers ("trip 2"). `lockedReason` replaces remove with a lock.
 */
export function RowActions({
  label,
  onDuplicate,
  onRemove,
  removeDisabled = false,
  lockedReason,
}: {
  label: string;
  onDuplicate: () => void;
  onRemove: () => void;
  removeDisabled?: boolean;
  lockedReason?: string;
}) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Duplicate ${label}`}
        title="Duplicate"
        className="text-muted-foreground hover:text-foreground"
        onClick={onDuplicate}
      >
        <Copy />
      </Button>
      {lockedReason ? (
        <span
          className="flex size-8 items-center justify-center text-muted-foreground"
          title={lockedReason}
        >
          <Lock className="size-3.5" />
          <span className="sr-only">{lockedReason}</span>
        </span>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove ${label}`}
          title="Remove"
          className="text-muted-foreground hover:bg-danger-soft hover:text-destructive"
          disabled={removeDisabled}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      )}
    </div>
  );
}
