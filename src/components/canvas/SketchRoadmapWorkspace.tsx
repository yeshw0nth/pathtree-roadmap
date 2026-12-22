"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ReactFlowProvider, useReactFlow } from "@xyflow/react";
import { RefreshCw } from "lucide-react";
import { useCanvasAutosave } from "@/hooks/useCanvasAutosave";
import { useCanvasHistory } from "@/hooks/useCanvasHistory";
import { calculateCanvasProgress } from "@/lib/canvas-utils";
import type { RoadmapDetailData } from "@/lib/dal/roadmaps";
import { Button } from "@/components/ui/button";
import { CanvasListView } from "@/components/canvas/CanvasListView";
import { CanvasNodeInspector } from "@/components/canvas/CanvasNodeInspector";
import { CanvasToolbar } from "@/components/canvas/CanvasToolbar";
import { SketchCanvasFlow } from "@/components/canvas/SketchCanvasFlow";
import { ShareCollaborateDialog } from "@/components/roadmap/ShareCollaborateDialog";

interface SketchRoadmapWorkspaceProps {
  data: RoadmapDetailData;
  todayIso: string;
  appUrl: string;
  backHref?: string | null;
  extraToolbarAction?: React.ReactNode;
}

function WorkspaceInner({
  data,
  todayIso,
  appUrl,
  backHref = "/dashboard",
  extraToolbarAction,
}: SketchRoadmapWorkspaceProps) {
  const router = useRouter();
  const { fitView } = useReactFlow();
  const canEdit = data.role === "owner" || data.role === "editor";
  const canShare = data.role === "owner";

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"canvas" | "list">("canvas");
  const [shareOpen, setShareOpen] = useState(false);

  const { saveStatus, errorMsg, scheduleSave } = useCanvasAutosave({
    roadmapId: data.roadmap.id,
    initialUpdatedAt: data.roadmap.updated_at,
    canEdit,
  });

  const {
    canvas,
    canUndo,
    canRedo,
    commitCanvas,
    setTransientNodes,
    addNode,
    sproutNode,
    updateNode,
    toggleNodeDone,
    deleteNode,
    autoTidy,
    undo,
    redo,
  } = useCanvasHistory({
    initialCanvas: data.canvasData,
    canEdit,
    onChange: scheduleSave,
    onSelectNode: setSelectedNodeId,
  });

  const selectedNode = canvas.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const progress = calculateCanvasProgress(canvas.nodes);

  return (
    <div className="relative h-[calc(100vh-3.5rem)] min-h-[520px] w-full overflow-hidden">
      <CanvasToolbar
        title={data.roadmap.title}
        progress={progress}
        viewMode={viewMode}
        saveStatus={saveStatus}
        canEdit={canEdit}
        canShare={canShare}
        canUndo={canUndo}
        canRedo={canRedo}
        backHref={backHref}
        extraAction={extraToolbarAction}
        onAddNode={addNode}
        onUndo={undo}
        onRedo={redo}
        onAutoTidy={() => {
          autoTidy();
          window.setTimeout(() => void fitView({ padding: 0.2, maxZoom: 1 }), 80);
        }}
        onFitView={() => void fitView({ padding: 0.2, maxZoom: 1 })}
        onToggleView={setViewMode}
        onOpenShare={canShare ? () => setShareOpen(true) : undefined}
      />

      {errorMsg && (
        <div
          role="alert"
          className="absolute top-18 left-1/2 z-30 flex max-w-md -translate-x-1/2 items-center gap-2 rounded-xl border border-destructive/40 bg-card px-3.5 py-2 text-xs text-destructive sketch-shadow-sm"
        >
          <span>{errorMsg}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="size-3.5" />
            Reload
          </Button>
        </div>
      )}

      {viewMode === "canvas" ? (
        <SketchCanvasFlow
          canvas={canvas}
          todayIso={todayIso}
          canEdit={canEdit}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
          onCommitCanvas={commitCanvas}
          onTransientNodes={setTransientNodes}
          onSprout={sproutNode}
          onToggleDone={toggleNodeDone}
          onCommitTitle={(nodeId, title) => updateNode(nodeId, { title })}
          onToggleEdgeStyle={(edgeId) =>
            commitCanvas({
              ...canvas,
              edges: canvas.edges.map((e) =>
                e.id === edgeId
                  ? {
                      ...e,
                      data: {
                        ...e.data,
                        style: e.data?.style === "dotted" ? "solid" : "dotted",
                      },
                    }
                  : e,
              ),
            })
          }
          onDeleteEdge={(edgeId) =>
            commitCanvas({
              ...canvas,
              edges: canvas.edges.filter((e) => e.id !== edgeId),
            })
          }
          onAddFirstNode={addNode}
        />
      ) : (
        <CanvasListView
          nodes={canvas.nodes}
          todayIso={todayIso}
          canEdit={canEdit}
          onSelectNode={setSelectedNodeId}
          onToggleDone={toggleNodeDone}
          onAddNode={addNode}
        />
      )}

      <CanvasNodeInspector
        node={selectedNode}
        canEdit={canEdit}
        onClose={() => setSelectedNodeId(null)}
        onUpdateNode={updateNode}
        onDeleteNode={deleteNode}
      />

      {canShare && (
        <ShareCollaborateDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          roadmap={data.roadmap}
          members={data.members}
          invites={data.invites}
          appUrl={appUrl}
          onMutated={() => router.refresh()}
        />
      )}
    </div>
  );
}

export function SketchRoadmapWorkspace(props: SketchRoadmapWorkspaceProps) {
  return (
    <ReactFlowProvider>
      <WorkspaceInner {...props} />
    </ReactFlowProvider>
  );
}
