"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import type { CanvasData } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";
import { ImportExportStudioDialog } from "@/components/exchange/ImportExportStudioDialog";

interface ImportExportStudioTriggerProps {
  variant?: "toolbar" | "dashboard";
  title?: string;
  canvas?: CanvasData;
  canEdit?: boolean;
  onApplyCanvas?: (next: CanvasData) => void;
  onFitView?: () => void;
}

export function ImportExportStudioTrigger({
  variant = "toolbar",
  title,
  canvas,
  canEdit = false,
  onApplyCanvas,
  onFitView,
}: ImportExportStudioTriggerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {variant === "dashboard" ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
          className="min-h-11 gap-1.5 sm:min-h-9"
        >
          <Sparkles className="size-4" />
          <span>AI / Import</span>
        </Button>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          title="AI Prompts, Import & Export"
          aria-label="Open AI Studio & Exchange"
          onClick={() => setOpen(true)}
          className="min-h-8 gap-1 px-2 text-xs"
        >
          <Sparkles className="size-3.5" />
          <span className="hidden lg:inline">AI</span>
        </Button>
      )}

      <ImportExportStudioDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        canvas={canvas}
        canEdit={canEdit}
        onApplyCanvas={onApplyCanvas}
        onFitView={onFitView}
      />
    </>
  );
}
