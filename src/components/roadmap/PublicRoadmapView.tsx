"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CopyPlus, Loader2 } from "lucide-react";
import { cloneRoadmapAction } from "@/lib/actions/roadmaps";
import type { RoadmapRecord } from "@/lib/dal/roadmaps";
import type { CanvasData } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";
import { Stamp } from "@/components/ui/stamp";
import { SketchRoadmapWorkspace } from "@/components/canvas/SketchRoadmapWorkspace";

interface PublicRoadmapViewProps {
  roadmap: RoadmapRecord;
  canvasData: CanvasData;
  todayIso: string;
  isAuthenticated: boolean;
}

export function PublicRoadmapView({
  roadmap,
  canvasData,
  todayIso,
  isAuthenticated,
}: PublicRoadmapViewProps) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCloning, startClone] = useTransition();

  function handleClone() {
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent(`/r/${roadmap.share_slug}`)}`);
      return;
    }

    setErrorMessage(null);
    startClone(async () => {
      const result = await cloneRoadmapAction({ shareSlug: roadmap.share_slug });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      router.push(`/roadmaps/${result.data.id}`);
    });
  }

  return (
    <div className="relative flex flex-1 flex-col">
      {errorMessage && (
        <div
          role="alert"
          className="absolute top-20 left-1/2 z-40 max-w-md -translate-x-1/2 rounded-xl border border-destructive/40 bg-card px-4 py-2 text-xs text-destructive sketch-shadow-sm"
        >
          {errorMessage}
        </div>
      )}

      <SketchRoadmapWorkspace
        data={{
          roadmap,
          role: "viewer_public",
          canvasData,
          members: [],
          invites: [],
        }}
        todayIso={todayIso}
        appUrl=""
        backHref={isAuthenticated ? "/dashboard" : null}
        extraToolbarAction={
          <div className="flex items-center gap-1.5">
            <span className="hidden rotate-[-2deg] sm:inline-flex">
              <Stamp name="stamp-draft" text="READ ONLY" w={72} seed="public-readonly-stamp" />
            </span>
            <Button
              type="button"
              size="sm"
              disabled={isCloning}
              onClick={handleClone}
              className="min-h-8 gap-1 rounded-xl px-3 text-xs"
            >
              {isCloning ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CopyPlus className="size-3.5" />
              )}
              <span>Clone to My Maps</span>
            </Button>
          </div>
        }
      />
    </div>
  );
}
