"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ReactFlowProvider, useReactFlow } from "@xyflow/react";
import { RefreshCw } from "lucide-react";
import { useCanvasAutosave } from "@/hooks/useCanvasAutosave";
import { useCanvasHistory } from "@/hooks/useCanvasHistory";
import { useRoadmapRealtime } from "@/hooks/useRoadmapRealtime";
import { calculateCanvasProgress } from "@/lib/canvas-utils";
import type { RoadmapDetailData } from "@/lib/dal/roadmaps";
import { Button } from "@/components/ui/button";
import { CanvasListView } from "@/components/canvas/CanvasListView";
import { CanvasToolbar } from "@/components/canvas/CanvasToolbar";
import { DueSoonStrip } from "@/components/canvas/DueSoonStrip";
import { PresenceBar } from "@/components/canvas/PresenceBar";
import type { PaperMenuTarget } from "@/components/canvas/context-menu-items";
import { SketchCanvasFlow } from "@/components/canvas/SketchCanvasFlow";
import { WorkspaceOverlays } from "@/components/canvas/WorkspaceOverlays";

interface SketchRoadmapWorkspaceProps {
  data: RoadmapDetailData;
  todayIso: string;
  appUrl: string;
  backHref?: string | null;
  extraToolbarAction?: React.ReactNode;
  currentUserId?: string | null;
  currentUserEmail?: string | null;
}

function WorkspaceInner({
  data, todayIso, appUrl, backHref = "/dashboard", extraToolbarAction,
  currentUserId = null, currentUserEmail = null,
}: SketchRoadmapWorkspaceProps) {
  const router = useRouter();
  const { fitView } = useReactFlow();
  const canEdit = data.role === "owner" || data.role === "editor";
  const canShare = data.role === "owner";
  const isPublicView = data.role === "viewer_public";

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [inspectorNodeId, setInspectorNodeId] = useState<string | null>(null);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [autoFocusNodeId, setAutoFocusNodeId] = useState<string | null>(null);
  const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null);
  const [menuTarget, setMenuTarget] = useState<PaperMenuTarget | null>(null);
  const [picker, setPicker] = useState<{
    open: boolean; mode: "sticker" | "stamp"; targetNodeId?: string; dropPos?: { x: number; y: number };
  }>({ open: false, mode: "sticker" });
  const [viewMode, setViewMode] = useState<"canvas" | "list">("canvas");
  const [shareOpen, setShareOpen] = useState(false);

  const broadcastRef = useRef<(updatedAt: string, snapshot: typeof data.canvasData) => void>(() => {});
  const canvasRef = useRef(data.canvasData);

  const { saveStatus, errorMsg, isDirty, scheduleSave, markSynced } = useCanvasAutosave({
    roadmapId: data.roadmap.id,
    initialUpdatedAt: data.roadmap.updated_at,
    canEdit,
    onSaved: (updatedAt, snapshot) => broadcastRef.current(updatedAt, snapshot),
  });

  const history = useCanvasHistory({
    initialCanvas: data.canvasData,
    canEdit,
    onChange: scheduleSave,
    onSelectNode: setSelectedNodeId,
  });

  useEffect(() => {
    canvasRef.current = history.canvas;
  }, [history.canvas]);

  const realtime = useRoadmapRealtime({
    roadmapId: data.roadmap.id,
    shareSlug: data.roadmap.share_slug,
    isPublicView,
    initialUpdatedAt: data.roadmap.updated_at,
    initialCanvas: data.canvasData,
    currentUserId,
    currentUserEmail,
    activeNodeId: inspectorNodeId ?? selectedNodeId,
    isLocalDirty: isDirty,
    getLocalCanvas: () => canvasRef.current,
    onApplyRemoteCanvas: (next, updatedAt) => {
      markSynced(updatedAt);
      history.replaceFromRemote(next);
    },
  });

  useEffect(() => {
    broadcastRef.current = realtime.broadcastCanvasSaved;
  }, [realtime.broadcastCanvasSaved]);

  const { canvas } = history;
  const inspectedNode = canvas.nodes.find((n) => n.id === inspectorNodeId) ?? null;
  const progress = calculateCanvasProgress(canvas.nodes);
  const stampTarget = picker.targetNodeId ? canvas.nodes.find((n) => n.id === picker.targetNodeId) : undefined;

  const focusAndZoom = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    setViewMode("canvas");
    window.setTimeout(() => void fitView({ nodes: [{ id: nodeId }], padding: 0.9, maxZoom: 1.15, duration: 300 }), 40);
  };

  const handleTidyOrUntidy = () => {
    history.tidyOrUntidy();
    window.setTimeout(() => void fitView({ padding: 0.2, maxZoom: 1, duration: 250 }), 80);
  };

  return (
    <div className="relative flex h-[calc(100vh-3.5rem)] min-h-[520px] w-full flex-col overflow-hidden bg-canvas-bg">
      <CanvasToolbar
        title={data.roadmap.title} canvas={canvas} progress={progress} viewMode={viewMode}
        saveStatus={saveStatus} canEdit={canEdit} canShare={canShare}
        canUndo={history.canUndo} canRedo={history.canRedo}
        hasPreTidySnapshot={history.hasPreTidySnapshot} isFocusMode={Boolean(focusedNodeId)}
        backHref={backHref} extraAction={extraToolbarAction}
        onAddNode={history.addNode} onAddSticky={() => history.addStickyAt({ x: 80, y: 80 })}
        onAddSketch={() => history.addSketchAt({ x: 100, y: 120 })}
        onOpenStickerPicker={() => setPicker({ open: true, mode: "sticker", dropPos: { x: 60, y: 60 } })}
        onUndo={history.undo} onRedo={history.redo} onTidyOrUntidy={handleTidyOrUntidy}
        onExitFocus={() => setFocusedNodeId(null)}
        onFitView={() => void fitView({ padding: 0.2, maxZoom: 1 })}
        onToggleView={setViewMode} onApplyCanvas={history.commitCanvas}
        onOpenShare={canShare ? () => setShareOpen(true) : undefined}
      />

      {errorMsg && (
        <div role="alert" className="absolute top-18 left-1/2 z-30 flex max-w-md -translate-x-1/2 items-center gap-2 rounded-xl border border-destructive/40 bg-card px-3.5 py-2 text-xs text-destructive sketch-shadow-sm">
          <span>{errorMsg}</span>
          <Button type="button" size="sm" variant="outline" onClick={() => window.location.reload()}>
            <RefreshCw className="size-3.5" />Reload
          </Button>
        </div>
      )}

      <div className="relative min-h-0 flex-1">
      {viewMode === "canvas" ? (
        <SketchCanvasFlow
          canvas={canvas} todayIso={todayIso} canEdit={canEdit}
          selectedNodeId={selectedNodeId} focusedNodeId={focusedNodeId}
          autoFocusNodeId={autoFocusNodeId} editingEdgeId={editingEdgeId}
          onSelectNode={setSelectedNodeId} onClearAutoFocus={() => setAutoFocusNodeId(null)}
          onFinishEdgeLabelEdit={() => setEditingEdgeId(null)}
          onCommitCanvas={history.commitCanvas} onTransientNodes={history.setTransientNodes}
          onSprout={history.sproutNode} onToggleDone={history.toggleNodeDone}
          onToggleTask={history.toggleTask} onAddTask={history.addTask} onDeleteTask={history.deleteTask}
          onCommitTitle={(nodeId, title) => history.updateNode(nodeId, { title })}
          onUpdateNodeData={history.updateNode}
          onDeleteNode={(id) => {
            history.deleteNode(id);
            if (inspectorNodeId === id) setInspectorNodeId(null);
            if (focusedNodeId === id) setFocusedNodeId(null);
          }}
          onOpenDetails={(id) => setInspectorNodeId(id)}
          onFocusBranch={(id) => setFocusedNodeId((cur) => (cur === id ? null : id))}
          onOpenStampPicker={(id) => setPicker({ open: true, mode: "stamp", targetNodeId: id })}
          onPromoteSticky={history.promoteSticky} onUpdateEdgeLabel={history.updateEdgeLabel}
          onDoubleClickPane={(pos) => setAutoFocusNodeId(history.addNodeAt(pos))}
          onOpenMenu={setMenuTarget} onAddFirstNode={history.addNode}
          cursors={realtime.cursors} onCursorMove={realtime.sendCursorPosition}
        />
      ) : (
        <CanvasListView
          nodes={canvas.nodes} todayIso={todayIso} canEdit={canEdit}
          onSelectNode={(id) => setInspectorNodeId(id)}
          onToggleDone={history.toggleNodeDone} onToggleTask={history.toggleTask}
          onAddTask={history.addTask} onDeleteTask={history.deleteTask} onAddNode={history.addNode}
        />
      )}

      <PresenceBar
        members={realtime.members}
        showPresenceControls={!isPublicView && Boolean(currentUserId)}
        cursorsSupported={realtime.cursorsSupported}
        cursorsEnabled={realtime.cursorsEnabled}
        onToggleCursors={() => realtime.setCursorsEnabled((prev) => !prev)}
        syncNotice={realtime.syncNotice}
        pendingRemote={realtime.pendingRemote}
        onApplyPending={realtime.applyPendingRemote}
        onDismissPending={realtime.dismissPendingRemote}
      />

      {viewMode === "canvas" && (
        <DueSoonStrip nodes={canvas.nodes} todayIso={todayIso} onFocusNode={focusAndZoom} />
      )}
      </div>

      <WorkspaceOverlays
        data={data} appUrl={appUrl} canEdit={canEdit} canShare={canShare}
        menuTarget={menuTarget} onCloseMenu={() => setMenuTarget(null)}
        menuCallbacks={{
          canEdit, hasPreTidySnapshot: history.hasPreTidySnapshot,
          onOpenDetails: (id) => setInspectorNodeId(id), onSprout: history.sproutNode,
          onSetStatus: history.setNodeStatus,
          onSetPriority: (id, priority) => history.updateNode(id, { priority }),
          onSetColor: (id, color) => history.updateNode(id, { color }),
          onOpenStampPicker: (id) => setPicker({ open: true, mode: "stamp", targetNodeId: id }),
          onDuplicateNode: history.duplicateNode,
          onFocusBranch: (id) => setFocusedNodeId((cur) => (cur === id ? null : id)),
          onDeleteNode: history.deleteNode,
          onTogglePinStraight: (id) => {
            const node = canvas.nodes.find((n) => n.id === id);
            if (node) history.updateNode(id, { isPinnedStraight: !node.data.isPinnedStraight });
          },
          onPromoteSticky: history.promoteSticky,
          onAddMilestoneAt: (pos) => setAutoFocusNodeId(history.addNodeAt(pos)),
          onAddStickyAt: history.addStickyAt, onAddSketchAt: history.addSketchAt,
          onOpenStickerDropAt: (pos) => setPicker({ open: true, mode: "sticker", dropPos: pos }),
          onTidyOrUntidy: handleTidyOrUntidy,
          onFitView: () => void fitView({ padding: 0.2, maxZoom: 1 }),
          onSwitchToList: () => setViewMode("list"),
          onToggleEdgeStyle: history.toggleEdgeStyle, onReverseEdge: history.reverseEdge,
          onEditEdgeLabel: (id) => setEditingEdgeId(id), onDeleteEdge: history.deleteEdge,
        }}
        picker={picker} stampKey={stampTarget?.data.stampKey}
        onPickerOpenChange={(open) => setPicker((prev) => ({ ...prev, open }))}
        onPickArt={(key) => {
          if (picker.mode === "stamp" && picker.targetNodeId) {
            history.updateNode(picker.targetNodeId, { stampKey: key ?? undefined });
          } else if (key) {
            history.addStickerAt(picker.dropPos ?? { x: 60, y: 60 }, key);
          }
        }}
        inspectedNode={inspectedNode} onCloseInspector={() => setInspectorNodeId(null)}
        onUpdateNode={history.updateNode}
        onDeleteNode={(id) => { history.deleteNode(id); setInspectorNodeId(null); }}
        shareOpen={shareOpen} onShareOpenChange={setShareOpen}
        onShareMutated={() => router.refresh()}
      />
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
