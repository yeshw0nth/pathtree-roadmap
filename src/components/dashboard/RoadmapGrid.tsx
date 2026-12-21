"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, SearchX } from "lucide-react";
import type { DashboardRoadmapItem } from "@/lib/dal/roadmaps";
import type { TimeframeType } from "@/lib/roadmap-utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardFilters } from "@/components/dashboard/DashboardFilters";
import { RoadmapCard } from "@/components/dashboard/RoadmapCard";
import { StarterTemplateCards } from "@/components/dashboard/StarterTemplateCards";
import { TemplatePickerModal } from "@/components/dashboard/TemplatePickerModal";

interface RoadmapGridProps {
  myRoadmaps: DashboardRoadmapItem[];
  sharedRoadmaps: DashboardRoadmapItem[];
  activeType: "all" | TimeframeType;
  activeQuery: string;
  todayIso: string;
}

export function RoadmapGrid({
  myRoadmaps,
  sharedRoadmaps,
  activeType,
  activeQuery,
  todayIso,
}: RoadmapGridProps) {
  const [modalOpen, setModalOpen] = useState(false);

  const hasFilters = activeType !== "all" || activeQuery.length > 0;
  const totalCount = myRoadmaps.length + sharedRoadmaps.length;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Your Roadmaps
          </h1>
          <p className="text-sm text-muted-foreground">
            Track active milestones, switch starter paths, or collaborate with your team.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-11 self-start sm:min-h-9 sm:self-auto"
        >
          <Plus className="size-4" />
          New Roadmap
        </Button>
      </div>

      <DashboardFilters activeType={activeType} activeQuery={activeQuery} />

      {totalCount === 0 && !hasFilters ? (
        <section className="rounded-xl border border-dashed border-border bg-muted/30 p-6 sm:p-8">
          <div className="mb-6 flex flex-col items-center gap-2 text-center">
            <h2 className="text-lg font-semibold text-foreground">
              Start your first roadmap
            </h2>
            <p className="max-w-prose text-sm text-muted-foreground">
              Pick one of our ready-made starter trees to jump in immediately, or begin with a blank central spine.
            </p>
          </div>
          <StarterTemplateCards onOpenBlankModal={() => setModalOpen(true)} />
        </section>
      ) : totalCount === 0 && hasFilters ? (
        <Card className="py-8 text-center">
          <CardHeader className="items-center">
            <div className="mb-1 flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <SearchX className="size-5" />
            </div>
            <CardTitle>No matching roadmaps</CardTitle>
            <CardDescription>
              Try clearing your search or choosing another timeframe filter.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted sm:min-h-9"
            >
              Reset Filters
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-10">
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">
                My Roadmaps{" "}
                <span className="ml-1 text-sm font-normal tabular-nums text-muted-foreground">
                  ({myRoadmaps.length})
                </span>
              </h2>
            </div>

            {myRoadmaps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No owned roadmaps match yet.{" "}
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                >
                  Create one now
                </button>
                .
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myRoadmaps.map((roadmap) => (
                  <RoadmapCard
                    key={roadmap.id}
                    roadmap={roadmap}
                    todayIso={todayIso}
                  />
                ))}
              </div>
            )}
          </section>

          {sharedRoadmaps.length > 0 && (
            <section className="flex flex-col gap-4">
              <h2 className="text-base font-semibold text-foreground">
                Shared With Me{" "}
                <span className="ml-1 text-sm font-normal tabular-nums text-muted-foreground">
                  ({sharedRoadmaps.length})
                </span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sharedRoadmaps.map((roadmap) => (
                  <RoadmapCard
                    key={roadmap.id}
                    roadmap={roadmap}
                    todayIso={todayIso}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <TemplatePickerModal open={modalOpen} onOpenChange={setModalOpen} />
    </div>
  );
}
