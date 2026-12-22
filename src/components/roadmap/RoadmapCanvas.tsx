"use client";

import { Plus } from "lucide-react";
import type {
  RoadmapLinkItem,
  RoadmapNodeItem,
  RoadmapRecord,
  RoadmapTaskItem,
} from "@/lib/dal/roadmaps";
import {
  buildStructuredRoadmapLayout,
  calculateRoadmapProgress,
  type BranchSide,
  type NodeStatus,
} from "@/lib/roadmap-utils";
import { Button } from "@/components/ui/button";
import { RoadmapHeaderCard } from "@/components/roadmap/RoadmapHeaderCard";
import { RoadmapMilestoneRow } from "@/components/roadmap/RoadmapMilestoneRow";
import { RoadmapNodeCard } from "@/components/roadmap/RoadmapNodeCard";

interface RoadmapCanvasProps {
  roadmap: RoadmapRecord;
  nodes: RoadmapNodeItem[];
  tasks: RoadmapTaskItem[];
  links: RoadmapLinkItem[];
  todayIso: string;
  selectedNodeId: string | null;
  canEdit: boolean;
  canShare?: boolean;
  togglingNodeId?: string | null;
  headerAction?: React.ReactNode;
  backHref?: string | null;
  onSelectNode: (nodeId: string) => void;
  onQuickToggleStatus?: (node: RoadmapNodeItem, nextStatus: NodeStatus) => void;
  onOpenAddNode?: (
    parentId: string | null,
    branchSide: BranchSide,
    parentTitle?: string,
  ) => void;
  onOpenShare?: () => void;
}

export function RoadmapCanvas({
  roadmap,
  nodes,
  tasks,
  links,
  todayIso,
  selectedNodeId,
  canEdit,
  canShare = false,
  togglingNodeId = null,
  headerAction,
  backHref = "/dashboard",
  onSelectNode,
  onQuickToggleStatus,
  onOpenAddNode,
  onOpenShare,
}: RoadmapCanvasProps) {
  const layout = buildStructuredRoadmapLayout(nodes);
  const progress = calculateRoadmapProgress(nodes);

  const taskCountMap = new Map<string, { done: number; total: number }>();
  for (const task of tasks) {
    const entry = taskCountMap.get(task.node_id) ?? { done: 0, total: 0 };
    entry.total += 1;
    if (task.is_completed) entry.done += 1;
    taskCountMap.set(task.node_id, entry);
  }

  const linkCountMap = new Map<string, number>();
  for (const link of links) {
    linkCountMap.set(link.node_id, (linkCountMap.get(link.node_id) ?? 0) + 1);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <RoadmapHeaderCard
        roadmap={roadmap}
        progress={progress}
        todayIso={todayIso}
        canEdit={canEdit}
        canShare={canShare}
        backHref={backHref}
        headerAction={headerAction}
        onOpenAddNode={onOpenAddNode}
        onOpenShare={onOpenShare}
      />

      {layout.rows.length === 0 ? (
        <section className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-14 text-center">
          <div className="rounded-xl border border-foreground/25 bg-card px-5 py-3 text-sm font-semibold text-foreground">
            Start Spine
          </div>
          <p className="max-w-md text-sm text-muted-foreground">
            {canEdit
              ? "Add your first center-spine milestone, then attach left or right branches for sub-topics, checklists, and links."
              : "This roadmap does not have any milestones yet."}
          </p>
          {canEdit && onOpenAddNode && (
            <Button
              type="button"
              onClick={() => onOpenAddNode(null, "center")}
              className="min-h-11 sm:min-h-9"
            >
              <Plus className="size-4" />
              Add First Milestone
            </Button>
          )}
        </section>
      ) : (
        <div className="flex flex-col">
          {layout.rows.map((row, index) => (
            <RoadmapMilestoneRow
              key={row.milestone.id}
              milestone={row.milestone}
              leftBranches={row.leftBranches}
              rightBranches={row.rightBranches}
              isLast={index === layout.rows.length - 1}
              taskCountMap={taskCountMap}
              linkCountMap={linkCountMap}
              todayIso={todayIso}
              selectedNodeId={selectedNodeId}
              canEdit={canEdit}
              togglingNodeId={togglingNodeId}
              onSelectNode={onSelectNode}
              onQuickToggleStatus={onQuickToggleStatus}
              onOpenAddNode={onOpenAddNode}
            />
          ))}

          {layout.orphans.length > 0 && (
            <div className="mt-6 flex flex-col gap-2 rounded-xl border border-dashed border-border p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Additional Nested Nodes
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {layout.orphans.map((node) => (
                  <RoadmapNodeCard
                    key={node.id}
                    node={node}
                    variant="branch"
                    taskCounts={taskCountMap.get(node.id) ?? { done: 0, total: 0 }}
                    linkCount={linkCountMap.get(node.id) ?? 0}
                    todayIso={todayIso}
                    isSelected={selectedNodeId === node.id}
                    canEdit={canEdit}
                    isToggling={togglingNodeId === node.id}
                    onSelect={onSelectNode}
                    onQuickToggleStatus={onQuickToggleStatus}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
