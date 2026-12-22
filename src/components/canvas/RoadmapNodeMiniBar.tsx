"use client";

import { useState } from "react";
import {
  Check,
  Focus,
  MoreHorizontal,
  Palette,
  PanelRight,
  Stamp as StampIcon,
} from "lucide-react";
import { CANVAS_COLOR_META } from "@/lib/canvas-utils";
import type { NodeStatus } from "@/lib/roadmap-utils";
import { CANVAS_NODE_COLORS, type CanvasNodeColor } from "@/lib/schemas/canvas";

interface RoadmapNodeMiniBarProps {
  nodeId: string;
  color: CanvasNodeColor;
  status: NodeStatus;
  canEdit: boolean;
  onOpenDetails: () => void;
  onToggleDone: () => void;
  onPickColor: (color: CanvasNodeColor) => void;
  onOpenStampPicker: () => void;
  onFocusBranch: () => void;
  onOpenMenu: (clientX: number, clientY: number) => void;
}

export function RoadmapNodeMiniBar({
  nodeId,
  color,
  status,
  canEdit,
  onOpenDetails,
  onToggleDone,
  onPickColor,
  onOpenStampPicker,
  onFocusBranch,
  onOpenMenu,
}: RoadmapNodeMiniBarProps) {
  const [colorOpen, setColorOpen] = useState(false);

  return (
    <>
      <div className="nodrag nopan absolute -top-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-border bg-card/95 px-1.5 py-0.5 text-foreground backdrop-blur-xs sketch-shadow-sm">
        <button
          type="button"
          title="Open Details"
          aria-label="Open details"
          onClick={(e) => {
            e.stopPropagation();
            onOpenDetails();
          }}
          className="flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium hover:bg-muted"
        >
          <PanelRight className="size-3.5" />
          <span>Details</span>
        </button>
        {canEdit && (
          <>
            <button
              type="button"
              title="Toggle Done"
              aria-label={status === "done" ? "Mark pending" : "Mark done"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleDone();
              }}
              className={`flex size-7 items-center justify-center rounded-full hover:bg-muted ${
                status === "done" ? "text-status-done-fg" : ""
              }`}
            >
              <Check className="size-3.5" />
            </button>
            <button
              type="button"
              title="Pastel Color"
              aria-label="Change node color"
              onClick={(e) => {
                e.stopPropagation();
                setColorOpen((o) => !o);
              }}
              className="flex size-7 items-center justify-center rounded-full hover:bg-muted"
            >
              <Palette className="size-3.5" />
            </button>
            <button
              type="button"
              title="Corner Stamp"
              aria-label="Stamp node"
              onClick={(e) => {
                e.stopPropagation();
                onOpenStampPicker();
              }}
              className="flex size-7 items-center justify-center rounded-full hover:bg-muted"
            >
              <StampIcon className="size-3.5" />
            </button>
          </>
        )}
        <button
          type="button"
          title="Focus Branch"
          aria-label="Focus branch"
          onClick={(e) => {
            e.stopPropagation();
            onFocusBranch();
          }}
          className="flex size-7 items-center justify-center rounded-full hover:bg-muted"
        >
          <Focus className="size-3.5" />
        </button>
        <button
          type="button"
          title="More actions"
          aria-label="More options"
          onClick={(e) => {
            e.stopPropagation();
            onOpenMenu(e.clientX, e.clientY);
          }}
          className="flex size-7 items-center justify-center rounded-full hover:bg-muted"
        >
          <MoreHorizontal className="size-3.5" />
        </button>
      </div>

      {colorOpen && canEdit && (
        <div
          data-node-id={nodeId}
          className="nodrag nopan absolute -top-21 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-card px-2 py-1 sketch-shadow-sm"
        >
          {CANVAS_NODE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Set color ${CANVAS_COLOR_META[c].label}`}
              onClick={(e) => {
                e.stopPropagation();
                onPickColor(c);
                setColorOpen(false);
              }}
              className={`size-5 rounded-full border transition-transform hover:scale-110 ${CANVAS_COLOR_META[c].swatchClass} ${
                color === c ? "ring-2 ring-ring ring-offset-1 ring-offset-card" : ""
              }`}
            />
          ))}
        </div>
      )}
    </>
  );
}
