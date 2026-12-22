"use client";

import { useState } from "react";
import { Calendar, ChevronDown, ChevronUp } from "lucide-react";
import { Tape } from "@/components/ui/tape";
import { isRoadmapNode } from "@/lib/canvas-utils";
import { formatTargetDateCountdown } from "@/lib/roadmap-utils";
import type { CanvasNode } from "@/lib/schemas/canvas";

interface DueSoonStripProps {
  nodes: CanvasNode[];
  todayIso: string;
  onFocusNode: (nodeId: string) => void;
}

export function DueSoonStrip({
  nodes,
  todayIso,
  onFocusNode,
}: DueSoonStripProps) {
  const [open, setOpen] = useState(false);

  const dueSoon = nodes
    .filter((node) => isRoadmapNode(node) && node.data.status !== "done" && node.data.status !== "skipped" && node.data.dueDate)
    .map((node) => ({
      node,
      countdown: formatTargetDateCountdown(node.data.dueDate, todayIso),
    }))
    .filter(
      (item): item is { node: CanvasNode; countdown: NonNullable<ReturnType<typeof formatTargetDateCountdown>> } =>
        Boolean(item.countdown) && item.countdown!.daysRemaining <= 7,
    )
    .sort((a, b) => a.countdown.daysRemaining - b.countdown.daysRemaining);

  if (dueSoon.length === 0) return null;

  return (
    <aside className="absolute right-3 bottom-3 z-20 flex flex-col items-end gap-1.5">
      {open && (
        <div className="relative w-64 max-w-[calc(100vw-1.5rem)] rounded-xl border border-sketch-ink/35 bg-card/95 p-3 pt-4 backdrop-blur-xs sketch-wobble sketch-shadow">
          <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2">
            <Tape kind="masking" length={52} height={14} seed="due-soon-tape" />
          </div>
          <p className="mb-2 font-hand text-xs font-bold tracking-wide text-muted-foreground uppercase">
            Due Soon ({dueSoon.length})
          </p>
          <ul className="flex max-h-52 flex-col gap-1 overflow-y-auto">
            {dueSoon.map(({ node, countdown }) => (
              <li key={node.id}>
                <button
                  type="button"
                  onClick={() => onFocusNode(node.id)}
                  className="flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1 truncate font-hand text-sm text-foreground">
                    {node.data.title}
                  </span>
                  <span
                    className={`shrink-0 font-sans text-[10px] font-medium tabular-nums ${
                      countdown.isOverdue ? "text-destructive" : "text-status-progress-fg"
                    }`}
                  >
                    {countdown.label}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sketch-ink/35 bg-status-progress px-3 py-1 font-hand text-xs font-bold text-status-progress-fg sketch-shadow-sm transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Calendar className="size-3.5" />
        <span>Due Soon ({dueSoon.length})</span>
        {open ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
      </button>
    </aside>
  );
}
