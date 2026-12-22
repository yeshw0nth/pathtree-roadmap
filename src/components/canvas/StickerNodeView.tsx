"use client";

import { MoreHorizontal, ZoomIn, ZoomOut, Trash2 } from "lucide-react";
import { Stamp } from "@/components/ui/stamp";
import { Sticker } from "@/components/ui/sticker";
import { isStampPresetKey } from "@/lib/sticker-catalog";
import type { SketchNodeExtra } from "@/components/canvas/SketchNode";

interface StickerNodeViewProps {
  id: string;
  data: SketchNodeExtra;
  selected: boolean;
}

export function StickerNodeView({ id, data, selected }: StickerNodeViewProps) {
  const key = data.stickerKey ?? "hundred";
  const scale = data.stickerScale ?? 1;
  const rot = data.isPinnedStraight ? 0 : data.rotationDeg ?? 0;
  const px = Math.round(92 * scale);

  return (
    <div
      style={{ transform: `rotate(${rot}deg)`, opacity: data.dimmed ? 0.2 : 1 }}
      className={`group relative flex items-center justify-center p-1 transition-opacity duration-150 ${
        selected ? "rounded-xl ring-2 ring-ring ring-offset-2 ring-offset-canvas-bg" : ""
      }`}
    >
      {selected && data.canEdit && (
        <div className="nodrag nopan absolute -top-10 left-1/2 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-border bg-card px-1.5 py-0.5 sketch-shadow-sm">
          <button
            type="button"
            aria-label="Shrink sticker"
            onClick={(e) => {
              e.stopPropagation();
              data.onUpdateData?.(id, { stickerScale: Math.max(0.5, Math.round((scale - 0.2) * 10) / 10) });
            }}
            className="flex size-7 items-center justify-center rounded-full text-foreground hover:bg-muted"
          >
            <ZoomOut className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Grow sticker"
            onClick={(e) => {
              e.stopPropagation();
              data.onUpdateData?.(id, { stickerScale: Math.min(2.4, Math.round((scale + 0.2) * 10) / 10) });
            }}
            className="flex size-7 items-center justify-center rounded-full text-foreground hover:bg-muted"
          >
            <ZoomIn className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Delete sticker"
            onClick={(e) => {
              e.stopPropagation();
              data.onDeleteNode?.(id);
            }}
            className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
          >
            <Trash2 className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="More options"
            onClick={(e) => {
              e.stopPropagation();
              data.onOpenMenu?.(id, e.clientX, e.clientY);
            }}
            className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <MoreHorizontal className="size-3.5" />
          </button>
        </div>
      )}

      {isStampPresetKey(key) ? (
        <Stamp name={key} w={Math.round(128 * scale)} seed={id} />
      ) : (
        <Sticker name={key} size={px} seed={id} rotate={0} />
      )}
    </div>
  );
}
