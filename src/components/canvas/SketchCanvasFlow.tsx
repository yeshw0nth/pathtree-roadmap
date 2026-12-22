"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  useNodesInitialized,
  useReactFlow,
  type Connection,
  type EdgeChangeset,
  type NodeChangeset,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Plus } from "lucide-react";
import { createCanvasId, getOppositeHandle } from "@/lib/canvas-utils";
import type { CanvasData, CanvasEdge, CanvasHandleId, CanvasNode } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";
import { SketchEdge, type SketchFlowEdge } from "@/components/canvas/SketchEdge";
import { SketchNode, type SketchFlowNode } from "@/components/canvas/SketchNode";

const NODE_TYPES = { sketch: SketchNode };
const EDGE_TYPES = { sketch: SketchEdge };

interface SketchCanvasFlowProps {
  canvas: CanvasData;
  todayIso: string;
  canEdit: boolean;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onCommitCanvas: (next: CanvasData) => void;
  onTransientNodes: (nextNodes: CanvasNode[]) => void;
  onSprout: (sourceNodeId: string, direction: CanvasHandleId) => void;
  onToggleDone: (nodeId: string) => void;
  onCommitTitle: (nodeId: string, nextTitle: string) => void;
  onToggleEdgeStyle: (edgeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onAddFirstNode: () => void;
}

function normalizeHandle(raw: string | null | undefined): CanvasHandleId | null {
  if (!raw) return null;
  const cleaned = raw.replace(/-t$/, "");
  return cleaned === "top" || cleaned === "right" || cleaned === "bottom" || cleaned === "left"
    ? cleaned
    : null;
}

function toCanvasNode(fn: SketchFlowNode): CanvasNode {
  const { title, status, priority, color, dueDate, notesMd, tasks, links, isMilestone } = fn.data;
  return {
    id: fn.id,
    type: "sketch",
    position: fn.position,
    data: { title, status, priority, color, dueDate, notesMd, tasks, links, isMilestone },
  };
}

export function SketchCanvasFlow({
  canvas, todayIso, canEdit, selectedNodeId,
  onSelectNode, onCommitCanvas, onTransientNodes,
  onSprout, onToggleDone, onCommitTitle,
  onToggleEdgeStyle, onDeleteEdge, onAddFirstNode,
}: SketchCanvasFlowProps) {
  const { fitView } = useReactFlow();
  const nodesInitialized = useNodesInitialized();
  const hasFittedRef = useRef(false);

  // @xyflow/react v13 hides nodes (`visibility: hidden`) until `measured` exists.
  const [measuredById, setMeasuredById] = useState<
    Record<string, { width?: number; height?: number }>
  >({});

  useEffect(() => {
    if (!hasFittedRef.current && nodesInitialized && canvas.nodes.length > 0) {
      hasFittedRef.current = true;
      void fitView({ padding: 0.2, maxZoom: 1 });
    }
  }, [nodesInitialized, canvas.nodes.length, fitView]);

  const flowNodes: SketchFlowNode[] = useMemo(
    () =>
      canvas.nodes.map((node) => ({
        id: node.id,
        type: "sketch",
        position: node.position,
        measured: measuredById[node.id],
        selected: node.id === selectedNodeId,
        data: { ...node.data, canEdit, todayIso, onSprout, onToggleDone, onCommitTitle },
      })),
    [canvas.nodes, measuredById, selectedNodeId, canEdit, todayIso, onSprout, onToggleDone, onCommitTitle],
  );

  const flowEdges: SketchFlowEdge[] = useMemo(
    () =>
      canvas.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: edge.sourceHandle ?? undefined,
        targetHandle: edge.targetHandle ? `${edge.targetHandle}-t` : undefined,
        type: "sketch",
        data: {
          style: edge.data?.style ?? "solid",
          label: edge.data?.label,
          canEdit,
          onToggleStyle: onToggleEdgeStyle,
          onDeleteEdge,
        },
      })),
    [canvas.edges, canEdit, onToggleEdgeStyle, onDeleteEdge],
  );

  const handleNodesChange = useCallback(
    (changes: NodeChangeset<SketchFlowNode>) => {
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

      if (!canEdit) return;
      const positionChanges = changes.getByType("position");
      const removeChanges = changes.getByType("remove");
      if (positionChanges.length === 0 && removeChanges.length === 0) return;

      const nextNodes = changes.applyTo(flowNodes).map(toCanvasNode);
      if (removeChanges.length > 0 || positionChanges.some((c) => c.dragging === false)) {
        const survivingIds = new Set(nextNodes.map((n) => n.id));
        onCommitCanvas({
          ...canvas,
          nodes: nextNodes,
          edges: canvas.edges.filter((e) => survivingIds.has(e.source) && survivingIds.has(e.target)),
        });
      } else {
        onTransientNodes(nextNodes);
      }
    },
    [canEdit, flowNodes, canvas, onCommitCanvas, onTransientNodes],
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChangeset<SketchFlowEdge>) => {
      if (!canEdit || changes.getByType("remove").length === 0) return;
      const nextEdges: CanvasEdge[] = changes.applyTo(flowEdges).map((fe) => ({
        id: fe.id,
        source: fe.source,
        target: fe.target,
        sourceHandle: normalizeHandle(fe.sourceHandle),
        targetHandle: normalizeHandle(fe.targetHandle),
        type: "sketch",
        data: { style: fe.data?.style ?? "solid", label: fe.data?.label },
      }));
      onCommitCanvas({ ...canvas, edges: nextEdges });
    },
    [canEdit, flowEdges, canvas, onCommitCanvas],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!canEdit || !connection.source || !connection.target || connection.source === connection.target) return;
      const sourceHandle = normalizeHandle(connection.sourceHandle) ?? "right";
      const targetHandle = normalizeHandle(connection.targetHandle) ?? getOppositeHandle(sourceHandle);
      onCommitCanvas({
        ...canvas,
        edges: [
          ...canvas.edges,
          { id: createCanvasId("e"), source: connection.source, target: connection.target, sourceHandle, targetHandle, type: "sketch", data: { style: "solid" } },
        ],
      });
    },
    [canEdit, canvas, onCommitCanvas],
  );

  return (
    <div className="relative h-full w-full bg-canvas-bg">
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={handleConnect}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        onPaneClick={() => onSelectNode(null)}
        nodesDraggable={canEdit}
        nodesConnectable={canEdit}
        deleteKeyCode={canEdit ? ["Backspace", "Delete"] : null}
        fitView
        fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
        minZoom={0.2}
        maxZoom={2}
        panOnDrag
        zoomOnPinch
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} color="var(--canvas-dot)" gap={24} size={1.6} />
        <Controls position="bottom-left" showInteractive={false} />
      </ReactFlow>

      {canvas.nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <div className="pointer-events-auto flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-dashed border-sketch-ink/40 bg-card/95 p-6 text-center sketch-wobble sketch-shadow">
            <h2 className="font-hand text-xl font-bold text-foreground">Your blank notebook canvas</h2>
            <p className="text-sm text-muted-foreground">
              {canEdit
                ? "Drop your first card, then hover its edges to sprout connected ideas in any direction."
                : "This roadmap canvas is empty."}
            </p>
            {canEdit && (
              <Button type="button" onClick={onAddFirstNode} className="min-h-11 sm:min-h-9">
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
