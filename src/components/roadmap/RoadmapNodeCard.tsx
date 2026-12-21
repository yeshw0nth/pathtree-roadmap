"use client";

import {
  Calendar,
  Check,
  CheckSquare,
  Circle,
  Link2,
  Loader2,
  Minus,
  Play,
} from "lucide-react";
import type { RoadmapNodeItem } from "@/lib/dal/roadmaps";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  formatTargetDateCountdown,
  type NodePriority,
  type NodeStatus,
} from "@/lib/roadmap-utils";
import { Badge } from "@/components/ui/badge";

interface RoadmapNodeCardProps {
  node: RoadmapNodeItem;
  variant: "milestone" | "branch";
  taskCounts: { done: number; total: number };
  linkCount: number;
  todayIso: string;
  isSelected?: boolean;
  canEdit: boolean;
  isToggling?: boolean;
  onSelect: (nodeId: string) => void;
  onQuickToggleStatus?: (node: RoadmapNodeItem, nextStatus: NodeStatus) => void;
}

const PRIORITY_STYLE: Record<NodePriority, string> = {
  core: "bg-primary text-primary-foreground",
  alternative:
    "border border-status-progress-border bg-status-progress text-status-progress-fg",
  anytime:
    "border border-status-anytime-border bg-status-anytime text-status-anytime-fg",
};

function getCardSurfaceClasses(
  status: string,
  variant: "milestone" | "branch",
  isSelected: boolean,
): string {
  const ringClass = isSelected ? "ring-2 ring-ring" : "";
  if (status === "done") {
    return `border-status-done-border bg-status-done/60 ${ringClass}`;
  }
  if (status === "in_progress") {
    return `border-status-progress-border bg-status-progress/60 ${ringClass}`;
  }
  if (status === "skipped") {
    return `border-border bg-muted/60 opacity-75 ${ringClass}`;
  }
  if (variant === "milestone") {
    return `border-foreground/30 bg-card ${ringClass}`;
  }
  return `border-border bg-card ${ringClass}`;
}

export function RoadmapNodeCard({
  node,
  variant,
  taskCounts,
  linkCount,
  todayIso,
  isSelected = false,
  canEdit,
  isToggling = false,
  onSelect,
  onQuickToggleStatus,
}: RoadmapNodeCardProps) {
  const status = node.status as NodeStatus;
  const priority = (node.priority in PRIORITY_STYLE
    ? node.priority
    : "core") as NodePriority;
  const countdown = formatTargetDateCountdown(node.due_date, todayIso);
  const nextStatus: NodeStatus = status === "done" ? "pending" : "done";

  return (
    <div
      className={`group flex w-full min-w-0 items-stretch rounded-xl border transition-colors duration-150 ${getCardSurfaceClasses(
        status,
        variant,
        isSelected,
      )}`}
    >
      {canEdit && onQuickToggleStatus && (
        <button
          type="button"
          disabled={isToggling}
          onClick={() => onQuickToggleStatus(node, nextStatus)}
          aria-label={
            status === "done"
              ? `Mark "${node.title}" as pending`
              : `Mark "${node.title}" as done`
          }
          className="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-l-xl text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50"
        >
          {isToggling ? (
            <Loader2 className="size-4 animate-spin" />
          ) : status === "done" ? (
            <span className="flex size-5 items-center justify-center rounded-full bg-status-done-fg text-background">
              <Check className="size-3.5 stroke-[2.5]" />
            </span>
          ) : status === "in_progress" ? (
            <span className="flex size-5 items-center justify-center rounded-full border border-status-progress-fg text-status-progress-fg">
              <Play className="size-2.5 fill-current" />
            </span>
          ) : status === "skipped" ? (
            <span className="flex size-5 items-center justify-center rounded-full border border-muted-foreground/50 text-muted-foreground">
              <Minus className="size-3" />
            </span>
          ) : (
            <Circle className="size-5 text-muted-foreground/70" />
          )}
        </button>
      )}

      <button
        type="button"
        onClick={() => onSelect(node.id)}
        className={`flex min-h-11 min-w-0 flex-1 flex-col items-start gap-1.5 px-3 py-2.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
          canEdit && onQuickToggleStatus
            ? "rounded-r-xl border-l border-border/60"
            : "rounded-xl"
        }`}
      >
        <div className="flex w-full min-w-0 items-start justify-between gap-2">
          <span
            className={`text-sm leading-snug break-words ${
              variant === "milestone" ? "font-semibold" : "font-medium"
            } ${
              status === "done" || status === "skipped"
                ? "text-muted-foreground line-through decoration-muted-foreground/60"
                : "text-foreground"
            }`}
          >
            {node.title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium ${PRIORITY_STYLE[priority]}`}
          >
            {PRIORITY_LABELS[priority]}
          </span>

          {status !== "pending" && (
            <Badge
              variant="outline"
              className="h-5 px-2 text-[11px] font-normal text-muted-foreground"
            >
              {STATUS_LABELS[status] ?? status}
            </Badge>
          )}

          {taskCounts.total > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-muted-foreground">
              <CheckSquare className="size-3" />
              {taskCounts.done}/{taskCounts.total}
            </span>
          )}

          {linkCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-muted-foreground">
              <Link2 className="size-3" />
              {linkCount}
            </span>
          )}

          {countdown && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] ${
                countdown.isOverdue
                  ? "font-medium text-destructive"
                  : "text-muted-foreground"
              }`}
            >
              <Calendar className="size-3" />
              {countdown.label}
            </span>
          )}
        </div>
      </button>
    </div>
  );
}
