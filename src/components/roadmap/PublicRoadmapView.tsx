"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CopyPlus, Loader2 } from "lucide-react";
import { cloneRoadmapAction } from "@/lib/actions/roadmaps";
import type {
  RoadmapLinkItem,
  RoadmapNodeItem,
  RoadmapRecord,
  RoadmapTaskItem,
} from "@/lib/dal/roadmaps";
import { Button } from "@/components/ui/button";
import { NodeDetailDrawer } from "@/components/roadmap/NodeDetailDrawer";
import { RoadmapCanvas } from "@/components/roadmap/RoadmapCanvas";

interface PublicRoadmapViewProps {
  roadmap: RoadmapRecord;
  nodes: RoadmapNodeItem[];
  tasks: RoadmapTaskItem[];
  links: RoadmapLinkItem[];
  todayIso: string;
  isAuthenticated: boolean;
}

export function PublicRoadmapView({
  roadmap,
  nodes,
  tasks,
  links,
  todayIso,
  isAuthenticated,
}: PublicRoadmapViewProps) {
  const router = useRouter();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCloning, startClone] = useTransition();

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedTasks = selectedNode
    ? tasks.filter((t) => t.node_id === selectedNode.id)
    : [];
  const selectedLinks = selectedNode
    ? links.filter((l) => l.node_id === selectedNode.id)
    : [];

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
    <div className="flex flex-1 flex-col">
      {errorMessage && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        </div>
      )}

      <RoadmapCanvas
        roadmap={roadmap}
        nodes={nodes}
        tasks={tasks}
        links={links}
        todayIso={todayIso}
        selectedNodeId={selectedNodeId}
        canEdit={false}
        canShare={false}
        backHref={isAuthenticated ? "/dashboard" : null}
        headerAction={
          <Button
            type="button"
            disabled={isCloning}
            onClick={handleClone}
            className="min-h-11 sm:min-h-9"
          >
            {isCloning ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CopyPlus className="size-4" />
            )}
            Clone to My Maps
          </Button>
        }
        onSelectNode={setSelectedNodeId}
      />

      <NodeDetailDrawer
        key={selectedNode?.id ?? "none"}
        roadmapId={roadmap.id}
        node={selectedNode}
        tasks={selectedTasks}
        links={selectedLinks}
        canEdit={false}
        onClose={() => setSelectedNodeId(null)}
        onMutated={() => router.refresh()}
      />
    </div>
  );
}
