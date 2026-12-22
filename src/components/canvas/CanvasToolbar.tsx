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
  Plus,
  Redo2,
  Share2,
  Undo2,
} from "lucide-react";
import { CANVAS_COLOR_META } from "@/lib/canvas-utils";
import type { RoadmapProgress } from "@/lib/roadmap-utils";
import { CANVAS_NODE_COLORS } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";

export type SaveStatus = "saved" | "saving" | "unsaved" | "error" | "conflict";

interface CanvasToolbarProps {
  title: string;
  progress: RoadmapProgress;
  viewMode: "canvas" | "list";
  saveStatus: SaveStatus;
  canEdit: boolean;
  canShare: boolean;
  canUndo: boolean;
  canRedo: boolean;
  backHref: string | null;
  extraAction?: React.ReactNode;
  onAddNode: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onAutoTidy: () => void;
  onFitView: () => void;
  onToggleView: (next: "canvas" | "list") => void;
  onOpenShare?: () => void;
}

export function CanvasToolbar({
  title,
  progress,
  viewMode,
  saveStatus,
  canEdit,
  canShare,
  canUndo,
  canRedo,
  backHref,
  extraAction,
  onAddNode,
  onUndo,
  onRedo,
  onAutoTidy,
  onFitView,
  onToggleView,
  onOpenShare,
}: CanvasToolbarProps) {
  const [legendOpen, setLegendOpen] = useState(false);

  return (
    <div className="pointer-events-none absolute top-3 right-3 left-3 z-20 flex flex-col items-center gap-2">
      <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-border bg-card/95 px-2.5 py-1.5 backdrop-blur-xs sketch-shadow-sm">
        {backHref && (
          <Link
            href={backHref}
            aria-label="Back to Dashboard"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" />
          </Link>
        )}

        <div className="flex max-w-44 min-w-0 items-center gap-2 px-1 sm:max-w-60">
          <span className="truncate font-hand text-sm font-bold text-foreground sm:text-base">
            {title}
          </span>
          <span className="hidden shrink-0 rounded-full border border-border bg-muted px-2 py-0.5 font-sans text-[11px] font-medium tabular-nums text-muted-foreground sm:inline-flex">
            {progress.done}/{progress.counted} · {progress.percent}%
          </span>
        </div>

        <div aria-hidden="true" className="hidden h-5 w-px bg-border sm:block" />

        {canEdit && (
          <>
            <Button
              type="button"
              size="sm"
              onClick={onAddNode}
              className="min-h-9 gap-1 rounded-xl px-3"
            >
              <Plus className="size-4" />
              <span>Node</span>
            </Button>

            <div className="flex items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={!canUndo}
                aria-label="Undo (Ctrl+Z)"
                onClick={onUndo}
              >
                <Undo2 className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={!canRedo}
                aria-label="Redo (Ctrl+Y)"
                onClick={onRedo}
              >
                <Redo2 className="size-4" />
              </Button>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onAutoTidy}
              className="hidden min-h-8 gap-1 px-2 text-xs sm:inline-flex"
            >
              <LayoutGrid className="size-3.5" />
              Tidy
            </Button>
          </>
        )}

        {viewMode === "canvas" && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Zoom to fit all nodes"
            onClick={onFitView}
          >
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

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onToggleView(viewMode === "canvas" ? "list" : "canvas")}
          aria-label={viewMode === "canvas" ? "Switch to List View" : "Switch to Canvas View"}
          className="min-h-8 gap-1 px-2 text-xs"
        >
          {viewMode === "canvas" ? (
            <>
              <List className="size-3.5" />
              <span className="hidden md:inline">List</span>
            </>
          ) : (
            <>
              <MapIcon className="size-3.5" />
              <span className="hidden md:inline">Canvas</span>
            </>
          )}
        </Button>

        {canShare && onOpenShare && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenShare}
            className="min-h-8 gap-1 px-2.5 text-xs"
          >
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
              <>
                <Loader2 className="size-3 animate-spin" />
                Saving…
              </>
            ) : saveStatus === "unsaved" ? (
              "Unsaved"
            ) : saveStatus === "error" || saveStatus === "conflict" ? (
              <>
                <CloudOff className="size-3" />
                {saveStatus === "conflict" ? "Conflict" : "Error"}
              </>
            ) : (
              <>
                <Check className="size-3" />
                Saved
              </>
            )}
          </span>
        )}
      </div>

      {legendOpen && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-border bg-card/95 px-3 py-2 text-xs backdrop-blur-xs sketch-shadow-sm">
          {CANVAS_NODE_COLORS.map((color) => (
            <span key={color} className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span
                className={`size-3 rounded-full border ${CANVAS_COLOR_META[color].swatchClass}`}
              />
              {CANVAS_COLOR_META[color].label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
