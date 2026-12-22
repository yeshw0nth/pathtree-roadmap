"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, Globe, Loader2, Trash2, Users } from "lucide-react";
import { softDeleteRoadmapAction } from "@/lib/actions/roadmaps";
import type { DashboardRoadmapItem } from "@/lib/dal/roadmaps";
import { TIMEFRAME_LABELS, formatTargetDateCountdown } from "@/lib/roadmap-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Stamp } from "@/components/ui/stamp";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface RoadmapCardProps {
  roadmap: DashboardRoadmapItem;
  todayIso: string;
}

export function RoadmapCard({ roadmap, todayIso }: RoadmapCardProps) {
  const router = useRouter();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const countdown = formatTargetDateCountdown(roadmap.target_date, todayIso);
  const { done, counted, percent } = roadmap.progress;
  const isComplete = counted > 0 && percent === 100;

  function handleDelete() {
    setErrorMessage(null);
    startDelete(async () => {
      const result = await softDeleteRoadmapAction({ roadmapId: roadmap.id });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      setConfirmingDelete(false);
      router.refresh();
    });
  }

  return (
    <Card className="group relative flex h-full flex-col border border-sketch-ink/25 bg-card sketch-shadow-sm transition-all hover:border-sketch-ink/45">
      {isComplete && (
        <div className="pointer-events-none absolute -top-3 right-3 z-10 rotate-6">
          <Stamp name="stamp-approved" text="DONE 100%" w={84} seed={`done-${roadmap.id}`} />
        </div>
      )}

      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">
              {TIMEFRAME_LABELS[roadmap.timeframe_type]}
            </Badge>
            {roadmap.role !== "owner" && (
              <Badge variant="outline" className="gap-1">
                <Users className="size-3" />
                {roadmap.role === "editor" ? "Editor" : "Viewer"}
              </Badge>
            )}
            {roadmap.is_public && (
              <Badge variant="outline" className="gap-1">
                <Globe className="size-3" />
                Public
              </Badge>
            )}
          </div>

          {roadmap.role === "owner" && !confirmingDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={`Delete ${roadmap.title}`}
              onClick={() => setConfirmingDelete(true)}
              className="min-h-11 min-w-11 text-muted-foreground hover:text-destructive sm:min-h-7 sm:min-w-7"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>

        <Link
          href={`/roadmaps/${roadmap.id}`}
          className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CardTitle className="line-clamp-2 font-hand text-xl font-bold transition-colors group-hover:text-primary">
            {roadmap.title}
          </CardTitle>
        </Link>

        {roadmap.description && (
          <CardDescription className="line-clamp-2">
            {roadmap.description}
          </CardDescription>
        )}
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-end gap-3">
        {countdown && (
          <div className={`inline-flex items-center gap-1.5 text-xs ${countdown.isOverdue ? "text-destructive" : "text-muted-foreground"}`}>
            <Calendar className="size-3.5 shrink-0" />
            <span>{countdown.label}</span>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
            <span>{done} / {counted} Done</span>
            <span className="font-medium text-foreground">{percent}%</span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full border border-sketch-ink/15 bg-muted"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${roadmap.title} progress`}
          >
            <div
              className={`h-full rounded-full transition-all duration-200 ${isComplete ? "bg-status-done-border" : "bg-primary"}`}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {errorMessage && (
          <p role="alert" className="text-xs text-destructive">{errorMessage}</p>
        )}
      </CardContent>

      {confirmingDelete ? (
        <CardFooter className="justify-between gap-2">
          <span className="text-xs text-muted-foreground">Delete map?</span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={isDeleting} onClick={() => setConfirmingDelete(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" size="sm" disabled={isDeleting} onClick={handleDelete}>
              {isDeleting && <Loader2 className="size-3.5 animate-spin" />}
              Delete
            </Button>
          </div>
        </CardFooter>
      ) : (
        <CardFooter className="justify-between">
          <Link
            href={`/roadmaps/${roadmap.id}`}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-sketch-ink/25 bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9"
          >
            Open Roadmap
          </Link>
        </CardFooter>
      )}
    </Card>
  );
}
