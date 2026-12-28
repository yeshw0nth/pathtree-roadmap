"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CloudOff,
  LayoutGrid,
  List,
  Loader2,
  Map as MapIcon,
  Maximize2,
  Palette,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  Share2,
  Smile,
  StickyNote,
  Undo2,
  X,
} from "lucide-react";
import { CANVAS_COLOR_META } from "@/lib/canvas-utils";
import type { RoadmapProgress } from "@/lib/roadmap-utils";
import { CANVAS_NODE_COLORS, type CanvasData } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/ui/mascot";
import { ExportPosterButton } from "@/components/canvas/ExportPosterButton";
import { ImportExportStudioTrigger } from "@/components/exchange/ImportExportStudioTrigger";

export type SaveStatus = "saved" | "saving" | "unsaved" | "error" | "conflict";

interface CanvasToolbarProps {
  title: string;
  canvas: CanvasData;
  progress: RoadmapProgress;
  viewMode: "canvas" | "list";
  saveStatus: SaveStatus;
  canEdit: boolean;
  canShare: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasPreTidySnapshot: boolean;
  isFocusMode: boolean;
  backHref: string | null;
  extraAction?: React.ReactNode;
  onAddNode: () => void;
  onAddSticky: () => void;
  onAddSketch: () => void;
  onOpenStickerPicker: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onTidyOrUntidy: () => void;
  onExitFocus: () => void;
  onFitView: () => void;
  onToggleView: (next: "canvas" | "list") => void;
  onApplyCanvas?: (next: CanvasData) => void;
  onOpenShare?: () => void;
}

export function CanvasToolbar({
  title, canvas, progress, viewMode, saveStatus, canEdit, canShare,
  canUndo, canRedo, hasPreTidySnapshot, isFocusMode, backHref, extraAction,
  onAddNode, onAddSticky, onAddSketch, onOpenStickerPicker,
  onUndo, onRedo, onTidyOrUntidy, onExitFocus, onFitView, onToggleView, onApplyCanvas, onOpenShare,
}: CanvasToolbarProps) {
  const [legendOpen, setLegendOpen] = useState(false);
  const isComplete = progress.counted > 0 && progress.percent === 100;

  return (
    <div className="relative z-20 flex shrink-0 flex-col items-center gap-2 bg-canvas-bg px-3 pt-2.5 pb-1">
      <div className="flex max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl border border-border bg-card/95 px-2 py-1.5 backdrop-blur-xs sketch-shadow-sm">
        {backHref && (
          <Link
            href={backHref}
            aria-label="Back to Dashboard"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" />
          </Link>
        )}

        <div className="flex max-w-48 min-w-0 items-center gap-2 px-1 sm:max-w-64 lg:max-w-76 xl:max-w-96">
          <span className="truncate font-hand text-sm font-bold text-foreground sm:text-base">{title}</span>
          <span className={`hidden shrink-0 rounded-full border px-2 py-0.5 font-sans text-[11px] font-medium tabular-nums sm:inline-flex ${isComplete ? "border-status-done-border bg-status-done text-status-done-fg" : "border-border bg-muted text-muted-foreground"}`}>
            {progress.done}/{progress.counted} · {progress.percent}%
          </span>
          {isComplete && (
            <span
              title="100% of roadmap milestones done!"
              className="hidden shrink-0 items-center sm:inline-flex motion-safe:animate-bounce"
            >
              <Mascot pose="celebrate" size={28} seed="toolbar-celebrate" label="Stubby celebrating 100% completion" shadow={false} />
            </span>
          )}
        </div>

        <div aria-hidden="true" className="hidden h-5 w-px bg-border sm:block" />

        {canEdit && (
          <>
            <Button type="button" size="sm" onClick={onAddNode} className="min-h-9 gap-1 rounded-xl px-2.5">
              <Plus className="size-4" />
              <span>Node</span>
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" title="Add Sticky Note" aria-label="Add sticky note" onClick={onAddSticky}>
              <StickyNote className="size-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" title="Add Sketch Card" aria-label="Add sketch card" onClick={onAddSketch}>
              <PenTool className="size-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" title="Place Sticker or Stamp" aria-label="Open sticker picker" onClick={onOpenStickerPicker}>
              <Smile className="size-4" />
            </Button>

            <div className="flex items-center gap-0.5">
              <Button type="button" variant="ghost" size="icon-sm" disabled={!canUndo} aria-label="Undo (Ctrl+Z)" onClick={onUndo}>
                <Undo2 className="size-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" disabled={!canRedo} aria-label="Redo (Ctrl+Y)" onClick={onRedo}>
                <Redo2 className="size-4" />
              </Button>
            </div>

            <Button
              type="button"
              variant={hasPreTidySnapshot ? "secondary" : "ghost"}
              size="sm"
              onClick={onTidyOrUntidy}
              className="hidden min-h-8 gap-1 px-2 text-xs sm:inline-flex"
            >
              {hasPreTidySnapshot ? <RotateCcw className="size-3.5" /> : <LayoutGrid className="size-3.5" />}
              {hasPreTidySnapshot ? "Untidy" : "Tidy"}
            </Button>
          </>
        )}

        {viewMode === "canvas" && (
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Zoom to fit all nodes" onClick={onFitView}>
            <Maximize2 className="size-4" />
          </Button>
        )}

        <Button
          type="button"
          variant={legendOpen ? "secondary" : "ghost"}
          size="icon-sm"
          aria-label="Toggle color legend"
          onClick={() => setLegendOpen((open) => !open)}
        >
          <Palette className="size-4" />
        </Button>

        <ImportExportStudioTrigger title={title} canvas={canvas} canEdit={canEdit} onApplyCanvas={onApplyCanvas} onFitView={onFitView} />

        <ExportPosterButton title={title} canvas={canvas} />

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onToggleView(viewMode === "canvas" ? "list" : "canvas")}
          aria-label={viewMode === "canvas" ? "Switch to List View" : "Switch to Canvas View"}
          className="min-h-8 gap-1 px-2 text-xs"
        >
          {viewMode === "canvas" ? <List className="size-3.5" /> : <MapIcon className="size-3.5" />}
          <span className="hidden md:inline">{viewMode === "canvas" ? "List" : "Canvas"}</span>
        </Button>

        {canShare && onOpenShare && (
          <Button type="button" variant="outline" size="sm" onClick={onOpenShare} className="min-h-8 gap-1 px-2.5 text-xs">
            <Share2 className="size-3.5" />
            <span className="hidden sm:inline">Share</span>
          </Button>
        )}

        {extraAction}

        {canEdit && (
          <span
            aria-live="polite"
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
              saveStatus === "error" || saveStatus === "conflict"
                ? "bg-destructive/10 text-destructive"
                : saveStatus === "saving" || saveStatus === "unsaved"
                  ? "bg-status-progress text-status-progress-fg"
                  : "bg-status-done text-status-done-fg"
            }`}
          >
            {saveStatus === "saving" ? (
              <><Loader2 className="size-3 animate-spin" />Saving…</>
            ) : saveStatus === "unsaved" ? (
              "Unsaved"
            ) : saveStatus === "error" || saveStatus === "conflict" ? (
              <><CloudOff className="size-3" />{saveStatus === "conflict" ? "Conflict" : "Error"}</>
            ) : (
              <><Check className="size-3" />Saved</>
            )}
          </span>
        )}
      </div>

      {isFocusMode && (
        <button
          type="button"
          onClick={onExitFocus}
          className="pointer-events-auto inline-flex min-h-8 items-center gap-1.5 rounded-full border border-sketch-ink/40 bg-card/95 px-3 py-1 font-hand text-xs font-bold text-foreground sketch-shadow-sm transition-transform hover:scale-105"
        >
          <span>Focus Mode Active</span>
          <span className="inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 font-sans text-[10px]">
            <X className="size-3" />
            Exit Focus
          </span>
        </button>
      )}

      {legendOpen && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-border bg-card/95 px-3 py-2 text-xs backdrop-blur-xs sketch-shadow-sm">
          {CANVAS_NODE_COLORS.map((color) => (
            <span key={color} className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className={`size-3 rounded-full border ${CANVAS_COLOR_META[color].swatchClass}`} />
              {CANVAS_COLOR_META[color].label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
