"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NodeFooterActionsProps {
  confirmDelete: boolean;
  isActionPending: boolean;
  onReorder: (direction: "up" | "down") => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}

export function NodeFooterActions({
  confirmDelete,
  isActionPending,
  onReorder,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: NodeFooterActionsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isActionPending}
          onClick={() => onReorder("up")}
        >
          <ArrowUp className="size-3.5" />
          Move Up
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isActionPending}
          onClick={() => onReorder("down")}
        >
          <ArrowDown className="size-3.5" />
          Move Down
        </Button>
      </div>

      {confirmDelete ? (
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isActionPending}
            onClick={onCancelDelete}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isActionPending}
            onClick={onConfirmDelete}
          >
            Confirm Delete
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={onRequestDelete}
        >
          <Trash2 className="size-3.5" />
          Delete Node
        </Button>
      )}
    </div>
  );
}
