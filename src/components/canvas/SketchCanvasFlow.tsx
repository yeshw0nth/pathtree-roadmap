"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background, BackgroundVariant, Controls, ReactFlow, useNodesInitialized, useReactFlow,
  type Connection, type EdgeChangeset, type NodeChangeset,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Plus } from "lucide-react";
import { createCanvasId, getNodeKind, getOppositeHandle, isRoadmapNode } from "@/lib/canvas-utils";
import { getFocusedBranchIds } from "@/lib/canvas-actions-helper";
import { useCanvasLongPress } from "@/hooks/useCanvasLongPress";
import type { RemoteCursor } from "@/hooks/useRoadmapRealtime";
import type { CanvasData, CanvasEdge, CanvasHandleId, CanvasNode, CanvasNodeData } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/ui/mascot";
import { RemoteCursorsOverlay } from "@/components/canvas/RemoteCursorsOverlay";
import { SketchEdge, type SketchFlowEdge } from "@/components/canvas/SketchEdge";
import { SketchNode, type SketchFlowNode } from "@/components/canvas/SketchNode";
import type { PaperMenuTarget } from "@/components/canvas/context-menu-items";

const NODE_TYPES = { sketch: SketchNode };
const EDGE_TYPES = { sketch: SketchEdge };

interface SketchCanvasFlowProps {
  canvas: CanvasData; todayIso: string; canEdit: boolean; selectedNodeId: string | null;
  focusedNodeId: string | null; autoFocusNodeId: string | null; editingEdgeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onClearAutoFocus: () => void; onFinishEdgeLabelEdit: () => void;
  onCommitCanvas: (next: CanvasData) => void; onTransientNodes: (nextNodes: CanvasNode[]) => void;
  onSprout: (sourceNodeId: string, direction: CanvasHandleId) => void;
  onToggleDone: (nodeId: string) => void;
  onToggleTask: (nodeId: string, taskId: string) => void;
  onAddTask: (nodeId: string, title: string) => void;
  onDeleteTask: (nodeId: string, taskId: string) => void;
  onCommitTitle: (nodeId: string, nextTitle: string) => void;
  onUpdateNodeData: (nodeId: string, patch: Partial<CanvasNodeData>) => void;
  onDeleteNode: (nodeId: string) => void; onOpenDetails: (nodeId: string) => void;
  onFocusBranch: (nodeId: string) => void; onOpenStampPicker: (nodeId: string) => void;
  onPromoteSticky: (nodeId: string) => void; onUpdateEdgeLabel: (edgeId: string, nextLabel: string) => void;
  onDoubleClickPane: (flowPos: { x: number; y: number }) => void;
  onOpenMenu: (target: PaperMenuTarget) => void; onAddFirstNode: () => void;
  cursors?: RemoteCursor[]; onCursorMove?: (x: number, y: number) => void;
}

const normalizeHandle = (raw: string | null | undefined): CanvasHandleId | null => {
  const cleaned = raw?.replace(/-t$/, "");
  return cleaned === "top" || cleaned === "right" || cleaned === "bottom" || cleaned === "left" ? cleaned : null;
};

const toCanvasNode = ({ id, position, data }: SketchFlowNode): CanvasNode => ({
  id, type: "sketch", position,
  data: {
    title: data.title, status: data.status, priority: data.priority, color: data.color,
    dueDate: data.dueDate, notesMd: data.notesMd, tasks: data.tasks, links: data.links,
    isMilestone: data.isMilestone, kind: data.kind, rotationDeg: data.rotationDeg ?? 0,
    isPinnedStraight: data.isPinnedStraight ?? false, stickerKey: data.stickerKey,
    stampKey: data.stampKey, stickerScale: data.stickerScale ?? 1, sketch: data.sketch,
  },
});

const menuKindForNode = (node: CanvasNode): "node" | "sticky" | "artifact" => {
  const k = getNodeKind(node);
  return k === "stickyNote" ? "sticky" : k === "sticker" || k === "sketchCard" ? "artifact" : "node";
};

export function SketchCanvasFlow(p: SketchCanvasFlowProps) {
  const { fitView, screenToFlowPosition } = useReactFlow();
  const nodesInitialized = useNodesInitialized();
  const hasFittedRef = useRef(false);
  // @xyflow/react v13 hides nodes (`visibility: hidden`) until `measured` exists.
  const [measuredById, setMeasuredById] = useState<Record<string, { width?: number; height?: number }>>({});
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const toggleExpand = useCallback((nodeId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!hasFittedRef.current && nodesInitialized && p.canvas.nodes.length > 0) {
      hasFittedRef.current = true;
      void fitView({ padding: 0.2, maxZoom: 1 });
    }
  }, [nodesInitialized, p.canvas.nodes.length, fitView]);

  const focusedIds = useMemo(
    () => (p.focusedNodeId ? getFocusedBranchIds(p.canvas.edges, p.focusedNodeId) : null),
    [p.canvas.edges, p.focusedNodeId],
  );

  const openNodeMenuById = useCallback((nodeId: string, clientX: number, clientY: number) => {
    const node = p.canvas.nodes.find((n) => n.id === nodeId);
    if (node) p.onOpenMenu({ kind: menuKindForNode(node), node, clientX, clientY });
  }, [p]);
  const flowNodes: SketchFlowNode[] = useMemo(() => p.canvas.nodes.map((node) => ({
    id: node.id, type: "sketch", position: node.position,
    measured: measuredById[node.id], selected: node.id === p.selectedNodeId,
    zIndex: expandedIds.has(node.id) ? 40 : node.id === p.selectedNodeId ? 25 : 1,
    data: {
      ...node.data, canEdit: p.canEdit, todayIso: p.todayIso,
      dimmed: focusedIds ? !focusedIds.has(node.id) : false,
      expanded: expandedIds.has(node.id), autoFocusTitle: node.id === p.autoFocusNodeId,
      onClearAutoFocus: p.onClearAutoFocus, onToggleExpand: toggleExpand, onSprout: p.onSprout,
      onToggleDone: p.onToggleDone, onToggleTask: p.onToggleTask, onAddTask: p.onAddTask,
      onDeleteTask: p.onDeleteTask, onCommitTitle: p.onCommitTitle, onUpdateData: p.onUpdateNodeData,
      onDeleteNode: p.onDeleteNode, onOpenMenu: openNodeMenuById, onOpenDetails: p.onOpenDetails,
      onFocusBranch: p.onFocusBranch, onOpenStampPicker: p.onOpenStampPicker, onPromoteSticky: p.onPromoteSticky,
    },
  })), [p, measuredById, focusedIds, expandedIds, toggleExpand, openNodeMenuById]);

  const flowEdges: SketchFlowEdge[] = useMemo(() =>
    p.canvas.edges.map((edge) => ({
      id: edge.id, source: edge.source, target: edge.target,
      sourceHandle: edge.sourceHandle ?? undefined,
      targetHandle: edge.targetHandle ? `${edge.targetHandle}-t` : undefined,
      type: "sketch",
      data: {
        style: edge.data?.style ?? "solid", label: edge.data?.label, canEdit: p.canEdit,
        dimmed: focusedIds ? !(focusedIds.has(edge.source) && focusedIds.has(edge.target)) : false,
        editingLabel: edge.id === p.editingEdgeId,
        onFinishLabelEdit: p.onFinishEdgeLabelEdit, onUpdateLabel: p.onUpdateEdgeLabel,
      },
    })), [p.canvas.edges, p.canEdit, p.editingEdgeId, p.onFinishEdgeLabelEdit, p.onUpdateEdgeLabel, focusedIds]);

  const handleNodesChange = useCallback((changes: NodeChangeset<SketchFlowNode>) => {
    const dimChanges = changes.getByType("dimensions");
    if (dimChanges.length > 0) {
      setMeasuredById((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const ch of dimChanges) {
          if (!ch.dimensions) continue;
          const cur = prev[ch.id];
          if (!cur || cur.width !== ch.dimensions.width || cur.height !== ch.dimensions.height) {
            next[ch.id] = ch.dimensions;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
    if (!p.canEdit) return;
    const posChanges = changes.getByType("position");
    const rmChanges = changes.getByType("remove");
    if (posChanges.length === 0 && rmChanges.length === 0) return;

    const nextNodes = changes.applyTo(flowNodes).map(toCanvasNode);
    if (rmChanges.length > 0 || posChanges.some((c) => c.dragging === false)) {
      const alive = new Set(nextNodes.map((n) => n.id));
      p.onCommitCanvas({ ...p.canvas, nodes: nextNodes, edges: p.canvas.edges.filter((e) => alive.has(e.source) && alive.has(e.target)) });
    } else {
      p.onTransientNodes(nextNodes);
    }
  }, [p, flowNodes]);

  const handleEdgesChange = useCallback((changes: EdgeChangeset<SketchFlowEdge>) => {
    if (!p.canEdit || changes.getByType("remove").length === 0) return;
    const nextEdges: CanvasEdge[] = changes.applyTo(flowEdges).map((fe) => ({
      id: fe.id, source: fe.source, target: fe.target,
      sourceHandle: normalizeHandle(fe.sourceHandle), targetHandle: normalizeHandle(fe.targetHandle),
      type: "sketch", data: { style: fe.data?.style ?? "solid", label: fe.data?.label },
    }));
    p.onCommitCanvas({ ...p.canvas, edges: nextEdges });
  }, [p, flowEdges]);

  const handleConnect = useCallback((conn: Connection) => {
    if (!p.canEdit || !conn.source || !conn.target || conn.source === conn.target) return;
    const sh = normalizeHandle(conn.sourceHandle) ?? "right";
    const th = normalizeHandle(conn.targetHandle) ?? getOppositeHandle(sh);
    p.onCommitCanvas({
      ...p.canvas,
      edges: [...p.canvas.edges, { id: createCanvasId("e"), source: conn.source, target: conn.target, sourceHandle: sh, targetHandle: th, type: "sketch", data: { style: "solid" } }],
    });
  }, [p]);

  const longPressHandlers = useCanvasLongPress((clientX, clientY) =>
    p.onOpenMenu({ kind: "canvas", flowPos: screenToFlowPosition({ x: clientX, y: clientY }), clientX, clientY }),
  );

  return (
    <div
      className="relative h-full w-full bg-canvas-bg"
      onDoubleClick={(e) => {
        if (!p.canEdit || !(e.target as HTMLElement).classList.contains("react-flow__pane")) return;
        p.onDoubleClickPane(screenToFlowPosition({ x: e.clientX, y: e.clientY }));
      }}
      onPointerMove={(e) => {
        if (!p.onCursorMove || e.pointerType !== "mouse") return;
        const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
        p.onCursorMove(pos.x, pos.y);
      }}
      {...longPressHandlers}
    >
      <ReactFlow
        nodes={flowNodes} edges={flowEdges} nodeTypes={NODE_TYPES} edgeTypes={EDGE_TYPES}
        onNodesChange={handleNodesChange} onEdgesChange={handleEdgesChange} onConnect={handleConnect}
        onNodeClick={(_, node) => {
          p.onSelectNode(node.id);
          const raw = p.canvas.nodes.find((n) => n.id === node.id);
          if (raw && isRoadmapNode(raw) && raw.data.tasks.length > 0) toggleExpand(node.id);
        }}
        onPaneClick={() => p.onSelectNode(null)}
        onNodeContextMenu={(e, node) => { e.preventDefault(); openNodeMenuById(node.id, e.clientX, e.clientY); }}
        onEdgeContextMenu={(e, edge) => {
          e.preventDefault();
          const raw = p.canvas.edges.find((item) => item.id === edge.id);
          if (raw) p.onOpenMenu({ kind: "edge", edge: raw, clientX: e.clientX, clientY: e.clientY });
        }}
        onPaneContextMenu={(e) => {
          e.preventDefault();
          p.onOpenMenu({ kind: "canvas", flowPos: screenToFlowPosition({ x: e.clientX, y: e.clientY }), clientX: e.clientX, clientY: e.clientY });
        }}
        nodesDraggable={p.canEdit} nodesConnectable={p.canEdit} zoomOnDoubleClick={false}
        deleteKeyCode={p.canEdit ? ["Backspace", "Delete"] : null}
        fitView fitViewOptions={{ padding: 0.16, maxZoom: 1 }} minZoom={0.2} maxZoom={2}
        panOnDrag zoomOnPinch proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} color="var(--canvas-dot)" gap={24} size={1.6} />
        <Controls position="bottom-left" showInteractive={false} />
        <RemoteCursorsOverlay cursors={p.cursors ?? []} />
      </ReactFlow>

      {p.canvas.nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <div className="pointer-events-auto flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-dashed border-sketch-ink/40 bg-card/95 p-6 text-center sketch-wobble sketch-shadow">
            <Mascot pose="write" size={84} seed="blank-canvas-stubby" label="Stubby ready to write on blank canvas" />
            <h2 className="font-hand text-xl font-bold text-foreground">Your blank notebook canvas</h2>
            <p className="text-sm text-muted-foreground">
              {p.canEdit ? "Double-click anywhere on the grid or click + Node to start mapping." : "This roadmap canvas is empty."}
            </p>
            {p.canEdit && (
              <Button type="button" onClick={p.onAddFirstNode} className="min-h-11 sm:min-h-9">
                <Plus className="size-4" />
                Add First Node
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
