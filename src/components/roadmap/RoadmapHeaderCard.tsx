"use client";

import Link from "next/link";
import { ArrowLeft, Calendar, Globe, Plus, Share2 } from "lucide-react";
import type { RoadmapRecord } from "@/lib/dal/roadmaps";
import {
  TIMEFRAME_LABELS,
  formatTargetDateCountdown,
  type BranchSide,
  type RoadmapProgress,
  type TimeframeType,
} from "@/lib/roadmap-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface RoadmapHeaderCardProps {
  roadmap: RoadmapRecord;
  progress: RoadmapProgress;
  todayIso: string;
  canEdit: boolean;
  canShare: boolean;
  backHref: string | null;
  headerAction?: React.ReactNode;
  onOpenAddNode?: (
    parentId: string | null,
    branchSide: BranchSide,
    parentTitle?: string,
  ) => void;
  onOpenShare?: () => void;
}

export function RoadmapHeaderCard({
  roadmap,
  progress,
  todayIso,
  canEdit,
  canShare,
  backHref,
  headerAction,
  onOpenAddNode,
  onOpenShare,
}: RoadmapHeaderCardProps) {
  const countdown = formatTargetDateCountdown(roadmap.target_date, todayIso);
  const timeframeLabel =
    TIMEFRAME_LABELS[roadmap.timeframe_type as TimeframeType] ??
    roadmap.timeframe_type;

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {backHref && (
              <Link
                href={backHref}
                className="inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ArrowLeft className="size-3.5" />
                Dashboard
              </Link>
            )}
            <Badge variant="secondary">{timeframeLabel}</Badge>
            {roadmap.is_public && (
              <Badge variant="outline" className="gap-1">
                <Globe className="size-3" />
                Public
              </Badge>
            )}
            {countdown && (
              <span
                className={`inline-flex items-center gap-1 text-xs ${
                  countdown.isOverdue
                    ? "font-medium text-destructive"
                    : "text-muted-foreground"
                }`}
              >
                <Calendar className="size-3.5" />
                {countdown.label}
              </span>
            )}
          </div>

          <h1 className="break-words text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {roadmap.title}
          </h1>
          {roadmap.description && (
            <p className="max-w-prose text-sm text-muted-foreground">
              {roadmap.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerAction}
          {canShare && onOpenShare && (
            <Button
              type="button"
              variant="outline"
              onClick={onOpenShare}
              className="min-h-11 sm:min-h-9"
            >
              <Share2 className="size-4" />
              Share &amp; Team
            </Button>
          )}
          {canEdit && onOpenAddNode && (
            <Button
              type="button"
              onClick={() => onOpenAddNode(null, "center")}
              className="min-h-11 sm:min-h-9"
            >
              <Plus className="size-4" />
              Add Milestone
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-1.5 sm:max-w-sm">
          <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
            <span>
              {progress.done} / {progress.counted} Done
            </span>
            <span className="font-medium text-foreground">
              {progress.percent}%
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={progress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Roadmap completion progress"
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-200"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-primary" />
            Core
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full border border-status-progress-border bg-status-progress" />
            Alternative
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full border border-status-anytime-border bg-status-anytime" />
            Anytime
          </span>
        </div>
      </div>
    </section>
  );
}
