"use client";

import { Plus } from "lucide-react";
import type { RoadmapNodeItem } from "@/lib/dal/roadmaps";
import type { BranchSide, NodeStatus } from "@/lib/roadmap-utils";
import { Button } from "@/components/ui/button";
import { RoadmapNodeCard } from "@/components/roadmap/RoadmapNodeCard";

interface RoadmapMilestoneRowProps {
  milestone: RoadmapNodeItem;
  leftBranches: RoadmapNodeItem[];
  rightBranches: RoadmapNodeItem[];
  isLast: boolean;
  taskCountMap: Map<string, { done: number; total: number }>;
  linkCountMap: Map<string, number>;
  todayIso: string;
  selectedNodeId: string | null;
  canEdit: boolean;
  togglingNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onQuickToggleStatus?: (node: RoadmapNodeItem, nextStatus: NodeStatus) => void;
  onOpenAddNode?: (
    parentId: string | null,
    branchSide: BranchSide,
    parentTitle?: string,
  ) => void;
}

export function RoadmapMilestoneRow({
  milestone,
  leftBranches,
  rightBranches,
  isLast,
  taskCountMap,
  linkCountMap,
  todayIso,
  selectedNodeId,
  canEdit,
  togglingNodeId,
  onSelectNode,
  onQuickToggleStatus,
  onOpenAddNode,
}: RoadmapMilestoneRowProps) {
  const msTasks = taskCountMap.get(milestone.id) ?? { done: 0, total: 0 };
  const msLinks = linkCountMap.get(milestone.id) ?? 0;

  return (
    <div className="relative flex flex-col">
      {/* Desktop (>=768px) 3-column symmetric spine */}
      <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_1.75rem_minmax(15rem,20rem)_1.75rem_minmax(0,1fr)] md:items-center md:py-3">
        <div className="flex min-w-0 flex-col items-end gap-2">
          {leftBranches.map((branch) => (
            <div key={branch.id} className="flex w-full max-w-xs items-center">
              <RoadmapNodeCard
                node={branch}
                variant="branch"
                taskCounts={taskCountMap.get(branch.id) ?? { done: 0, total: 0 }}
                linkCount={linkCountMap.get(branch.id) ?? 0}
                todayIso={todayIso}
                isSelected={selectedNodeId === branch.id}
                canEdit={canEdit}
                isToggling={togglingNodeId === branch.id}
                onSelect={onSelectNode}
                onQuickToggleStatus={onQuickToggleStatus}
              />
              <div
                aria-hidden="true"
                className={`h-0 w-4 shrink-0 border-t-2 ${
                  branch.connector_style === "dotted"
                    ? "border-dashed border-muted-foreground/60"
                    : "border-solid border-border"
                }`}
              />
            </div>
          ))}
          {canEdit && onOpenAddNode && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => onOpenAddNode(milestone.id, "left", milestone.title)}
              className="text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-3" />
              Branch Left
            </Button>
          )}
        </div>

        <div
          aria-hidden="true"
          className={`h-0 w-full border-t-2 ${
            leftBranches.length > 0 ? "border-border" : "border-transparent"
          }`}
        />

        <div className="relative flex flex-col items-center">
          {!isLast && (
            <div
              aria-hidden="true"
              className="absolute top-full left-1/2 h-6 w-0.5 -translate-x-1/2 bg-border"
            />
          )}
          <RoadmapNodeCard
            node={milestone}
            variant="milestone"
            taskCounts={msTasks}
            linkCount={msLinks}
            todayIso={todayIso}
            isSelected={selectedNodeId === milestone.id}
            canEdit={canEdit}
            isToggling={togglingNodeId === milestone.id}
            onSelect={onSelectNode}
            onQuickToggleStatus={onQuickToggleStatus}
          />
        </div>

        <div
          aria-hidden="true"
          className={`h-0 w-full border-t-2 ${
            rightBranches.length > 0 ? "border-border" : "border-transparent"
          }`}
        />

        <div className="flex min-w-0 flex-col items-start gap-2">
          {rightBranches.map((branch) => (
            <div key={branch.id} className="flex w-full max-w-xs items-center">
              <div
                aria-hidden="true"
                className={`h-0 w-4 shrink-0 border-t-2 ${
                  branch.connector_style === "dotted"
                    ? "border-dashed border-muted-foreground/60"
                    : "border-solid border-border"
                }`}
              />
              <RoadmapNodeCard
                node={branch}
                variant="branch"
                taskCounts={taskCountMap.get(branch.id) ?? { done: 0, total: 0 }}
                linkCount={linkCountMap.get(branch.id) ?? 0}
                todayIso={todayIso}
                isSelected={selectedNodeId === branch.id}
                canEdit={canEdit}
                isToggling={togglingNodeId === branch.id}
                onSelect={onSelectNode}
                onQuickToggleStatus={onQuickToggleStatus}
              />
            </div>
          ))}
          {canEdit && onOpenAddNode && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => onOpenAddNode(milestone.id, "right", milestone.title)}
              className="text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-3" />
              Branch Right
            </Button>
          )}
        </div>
      </div>

      {/* Mobile (<768px) stacked vertical tree */}
      <div className="flex flex-col gap-2 py-2 md:hidden">
        <RoadmapNodeCard
          node={milestone}
          variant="milestone"
          taskCounts={msTasks}
          linkCount={msLinks}
          todayIso={todayIso}
          isSelected={selectedNodeId === milestone.id}
          canEdit={canEdit}
          isToggling={togglingNodeId === milestone.id}
          onSelect={onSelectNode}
          onQuickToggleStatus={onQuickToggleStatus}
        />
        {(leftBranches.length > 0 || rightBranches.length > 0 || canEdit) && (
          <div className="ml-4 flex flex-col gap-2 border-l-2 border-border pl-3">
            {[...leftBranches, ...rightBranches].map((branch) => (
              <RoadmapNodeCard
                key={branch.id}
                node={branch}
                variant="branch"
                taskCounts={taskCountMap.get(branch.id) ?? { done: 0, total: 0 }}
                linkCount={linkCountMap.get(branch.id) ?? 0}
                todayIso={todayIso}
                isSelected={selectedNodeId === branch.id}
                canEdit={canEdit}
                isToggling={togglingNodeId === branch.id}
                onSelect={onSelectNode}
                onQuickToggleStatus={onQuickToggleStatus}
              />
            ))}
            {canEdit && onOpenAddNode && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenAddNode(milestone.id, "right", milestone.title)}
                className="min-h-11 self-start"
              >
                <Plus className="size-3.5" />
                Add Branch
              </Button>
            )}
          </div>
        )}
        {!isLast && <div aria-hidden="true" className="ml-5 h-3 w-0.5 bg-border" />}
      </div>
    </div>
  );
}
