"use client";

import { useState } from "react";
import { Tape } from "@/components/ui/tape";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CanvasData } from "@/lib/schemas/canvas";
import { AiPromptsTab } from "@/components/exchange/AiPromptsTab";
import { ExportTab } from "@/components/exchange/ExportTab";
import { ImportTab } from "@/components/exchange/ImportTab";

interface ImportExportStudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  canvas?: CanvasData;
  canEdit?: boolean;
  onApplyCanvas?: (next: CanvasData) => void;
  onFitView?: () => void;
  defaultTab?: "prompts" | "import" | "export";
}

export function ImportExportStudioDialog({
  open,
  onOpenChange,
  title,
  canvas,
  canEdit = false,
  onApplyCanvas,
  onFitView,
  defaultTab = "prompts",
}: ImportExportStudioDialogProps) {
  const hasCanvas = Boolean(canvas && title);
  const [tab, setTab] = useState<string>(defaultTab);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] w-full overflow-y-auto border border-sketch-ink/35 bg-popover pt-6 sketch-wobble sketch-shadow sm:max-w-xl">
        <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2">
          <Tape kind="washi-stripes" length={64} height={14} seed="ai-studio-tape" />
        </div>

        <DialogHeader>
          <DialogTitle className="font-hand text-2xl font-bold text-foreground">
            AI Studio &amp; Exchange
          </DialogTitle>
          <DialogDescription>
            Generate roadmaps with any AI, import JSON or Markdown outlines, or export portable `pathtree/v1` backups.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab} className="gap-3">
          <TabsList className={`grid h-10 w-full ${hasCanvas ? "grid-cols-3" : "grid-cols-2"}`}>
            <TabsTrigger value="prompts" className="min-h-8 text-xs sm:text-sm">
              AI Prompts
            </TabsTrigger>
            <TabsTrigger value="import" className="min-h-8 text-xs sm:text-sm">
              Import
            </TabsTrigger>
            {hasCanvas && (
              <TabsTrigger value="export" className="min-h-8 text-xs sm:text-sm">
                Export
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="prompts">
            <AiPromptsTab roadmapTitle={title} canvas={canvas} />
          </TabsContent>

          <TabsContent value="import">
            <ImportTab
              currentCanvas={canvas}
              canEdit={canEdit}
              onApplyCanvas={onApplyCanvas}
              onFitView={onFitView}
              onClose={() => onOpenChange(false)}
            />
          </TabsContent>

          {hasCanvas && canvas && title && (
            <TabsContent value="export">
              <ExportTab title={title} canvas={canvas} />
            </TabsContent>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
