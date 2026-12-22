"use client";

import { Calendar, Check, CheckSquare, Circle, Link2, Minus, Play, Plus } from "lucide-react";
import { CANVAS_COLOR_META } from "@/lib/canvas-utils";
import {
  STATUS_LABELS,
  formatTargetDateCountdown,
  type NodeStatus,
} from "@/lib/roadmap-utils";
import type { CanvasNode } from "@/lib/schemas/canvas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface CanvasListViewProps {
  nodes: CanvasNode[];
  todayIso: string;
  canEdit: boolean;
  onSelectNode: (nodeId: string) => void;
  onToggleDone: (nodeId: string) => void;
  onAddNode: () => void;
}

export function CanvasListView({
  nodes,
  todayIso,
  canEdit,
  onSelectNode,
  onToggleDone,
  onAddNode,
}: CanvasListViewProps) {
  const sorted = nodes
    .slice()
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);

  return (
    <div className="h-full w-full overflow-y-auto bg-canvas-bg pt-20 pb-12">
      <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4">
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-card/80 px-6 py-12 text-center sketch-wobble">
            <p className="font-hand text-lg font-bold text-foreground">
              Blank notebook page
            </p>
            <p className="text-sm text-muted-foreground">
              Add your first node to start sketching your roadmap.
            </p>
            {canEdit && (
              <Button type="button" onClick={onAddNode} className="min-h-11 sm:min-h-9">
                <Plus className="size-4" />
                Add First Node
              </Button>
            )}
          </div>
        ) : (
          sorted.map((node) => {
            const colorMeta =
              CANVAS_COLOR_META[node.data.color] ?? CANVAS_COLOR_META.cream;
            const status = node.data.status as NodeStatus;
            const doneTasks = node.data.tasks.filter((t) => t.isCompleted).length;
            const countdown = formatTargetDateCountdown(
              node.data.dueDate,
              todayIso,
            );

            return (
              <div
                key={node.id}
                className={`flex items-stretch rounded-xl border sketch-shadow-sm ${colorMeta.bgClass} ${colorMeta.textClass} ${colorMeta.borderClass}`}
              >
                {canEdit && (
                  <button
                    type="button"
                    aria-label={
                      status === "done"
                        ? `Mark "${node.data.title}" pending`
                        : `Mark "${node.data.title}" done`
                    }
                    onClick={() => onToggleDone(node.id)}
                    className="flex min-h-12 w-12 shrink-0 items-center justify-center rounded-l-xl border-r border-current/15 transition-colors hover:bg-current/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    {status === "done" ? (
                      <Check className="size-4 stroke-[2.5]" />
                    ) : status === "in_progress" ? (
                      <Play className="size-3.5 fill-current" />
                    ) : status === "skipped" ? (
                      <Minus className="size-4" />
                    ) : (
                      <Circle className="size-4 opacity-50" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onSelectNode(node.id)}
                  className="flex min-h-12 min-w-0 flex-1 flex-col items-start gap-1.5 rounded-r-xl px-3.5 py-2.5 text-left transition-colors hover:bg-current/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span
                      className={`break-words font-hand leading-snug ${
                        node.data.isMilestone ? "text-base font-bold" : "text-sm font-semibold"
                      } ${status === "done" || status === "skipped" ? "line-through opacity-75" : ""}`}
                    >
                      {node.data.title}
                    </span>
                    {node.data.isMilestone && (
                      <Badge variant="outline" className="shrink-0 font-sans text-[10px]">
                        Milestone
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-sans text-[11px] opacity-80">
                    <span>{STATUS_LABELS[status]}</span>
                    {node.data.tasks.length > 0 && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <CheckSquare className="size-3" />
                        {doneTasks}/{node.data.tasks.length}
                      </span>
                    )}
                    {node.data.links.length > 0 && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Link2 className="size-3" />
                        {node.data.links.length}
                      </span>
                    )}
                    {countdown && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3" />
                        {countdown.label}
                      </span>
                    )}
                  </div>
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
