"use client";

import { useCallback, useEffect, useState } from "react";
import {
  applyTidyWithSnapshot, canRedo, canUndo, createCanvasId, createHistoryState,
  createSketchCardNode, createStickerNode, createStickyNode, promoteStickyToNode,
  pushHistory, redoHistory, restoreUntidyPositions, spawnNodeInDirection, undoHistory,
} from "@/lib/canvas-utils";
import {
  addNodeTaskWithSync,
  applyManualNodeStatusWithChecklist,
  deleteNodeTaskWithSync,
  toggleNodeDoneWithChecklist,
  toggleNodeTaskWithSync,
} from "@/lib/checklist-sync";
import { duplicateCanvasNode, reverseCanvasEdge } from "@/lib/canvas-actions-helper";
import type { NodeStatus } from "@/lib/roadmap-utils";
import type { CanvasData, CanvasHandleId, CanvasNode, CanvasNodeData } from "@/lib/schemas/canvas";

interface UseCanvasHistoryOptions {
  initialCanvas: CanvasData;
  canEdit: boolean;
  onChange: (snapshot: CanvasData) => void;
  onSelectNode: (nodeId: string | null) => void;
}

const buildMilestone = (position: { x: number; y: number }, isFirst: boolean): CanvasNode => ({
  id: createCanvasId("n"),
  type: "sketch",
  position,
  data: {
    title: isFirst ? "Start Here" : "New Milestone",
    status: "pending", priority: "core", color: isFirst ? "butter" : "cream",
    dueDate: null, notesMd: "", tasks: [], links: [], isMilestone: true,
    kind: "milestone", rotationDeg: 0, isPinnedStraight: false, stickerScale: 1,
  },
});

export function useCanvasHistory({
  initialCanvas, canEdit, onChange, onSelectNode,
}: UseCanvasHistoryOptions) {
  const [history, setHistory] = useState(() => createHistoryState(initialCanvas));
  const canvas = history.present;
  const hasPreTidySnapshot = Boolean(canvas.meta?.preTidyPositions);

  const commitCanvas = useCallback((next: CanvasData) => {
    setHistory((prev) => pushHistory(prev, next));
    onChange(next);
  }, [onChange]);

  const setTransientNodes = useCallback((nextNodes: CanvasNode[]) => {
    setHistory((prev) => ({ ...prev, present: { ...prev.present, nodes: nextNodes } }));
  }, []);

  const replaceFromRemote = useCallback((next: CanvasData) => {
    setHistory((prev) => ({ ...prev, present: next }));
  }, []);

  const appendNode = useCallback((node: CanvasNode) => {
    commitCanvas({ ...canvas, nodes: [...canvas.nodes, node] });
    onSelectNode(node.id);
    return node.id;
  }, [canvas, commitCanvas, onSelectNode]);

  const addNodeAt = useCallback((pos: { x: number; y: number }) =>
    appendNode(buildMilestone(pos, canvas.nodes.length === 0)), [appendNode, canvas.nodes.length]);
  const addNode = useCallback(() => {
    const idx = canvas.nodes.length;
    return addNodeAt({ x: (idx % 3) * 60 - 60, y: idx * 80 });
  }, [canvas.nodes.length, addNodeAt]);
  const addStickyAt = useCallback((pos: { x: number; y: number }) => appendNode(createStickyNode(pos)), [appendNode]);
  const addSketchAt = useCallback((pos: { x: number; y: number }) => appendNode(createSketchCardNode(pos)), [appendNode]);
  const addStickerAt = useCallback((pos: { x: number; y: number }, key: string) => appendNode(createStickerNode(pos, key)), [appendNode]);

  const sproutNode = useCallback((sourceNodeId: string, direction: CanvasHandleId) => {
    const res = spawnNodeInDirection(canvas, sourceNodeId, direction);
    if (!res) return;
    commitCanvas(res.canvas);
    onSelectNode(res.newNode.id);
  }, [canvas, commitCanvas, onSelectNode]);

  const updateNode = useCallback((nodeId: string, patch: Partial<CanvasNodeData>) => {
    commitCanvas({
      ...canvas,
      nodes: canvas.nodes.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n)),
    });
  }, [canvas, commitCanvas]);

  const duplicateNode = useCallback((nodeId: string) => {
    const res = duplicateCanvasNode(canvas, nodeId);
    if (!res) return;
    commitCanvas(res.canvas);
    onSelectNode(res.duplicated.id);
  }, [canvas, commitCanvas, onSelectNode]);

  const promoteSticky = useCallback((stickyId: string) => {
    commitCanvas(promoteStickyToNode(canvas, stickyId, "branch"));
  }, [canvas, commitCanvas]);

  const toggleNodeDone = useCallback((nodeId: string) => {
    const target = canvas.nodes.find((n) => n.id === nodeId);
    if (target) updateNode(nodeId, toggleNodeDoneWithChecklist(target.data));
  }, [canvas.nodes, updateNode]);

  const setNodeStatus = useCallback((nodeId: string, nextStatus: NodeStatus) => {
    const target = canvas.nodes.find((n) => n.id === nodeId);
    if (target) updateNode(nodeId, applyManualNodeStatusWithChecklist(target.data, nextStatus));
  }, [canvas.nodes, updateNode]);

  const toggleTask = useCallback((nodeId: string, taskId: string) => {
    const target = canvas.nodes.find((n) => n.id === nodeId);
    if (target) updateNode(nodeId, toggleNodeTaskWithSync(target.data, taskId));
  }, [canvas.nodes, updateNode]);

  const addTask = useCallback((nodeId: string, title: string) => {
    const target = canvas.nodes.find((n) => n.id === nodeId);
    if (!target) return;
    updateNode(nodeId, addNodeTaskWithSync(target.data, { id: createCanvasId("t"), title, isCompleted: false }));
  }, [canvas.nodes, updateNode]);

  const deleteTask = useCallback((nodeId: string, taskId: string) => {
    const target = canvas.nodes.find((n) => n.id === nodeId);
    if (target) updateNode(nodeId, deleteNodeTaskWithSync(target.data, taskId));
  }, [canvas.nodes, updateNode]);

  const deleteNode = useCallback((nodeId: string) => {
    commitCanvas({
      ...canvas,
      nodes: canvas.nodes.filter((n) => n.id !== nodeId),
      edges: canvas.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
    });
    onSelectNode(null);
  }, [canvas, commitCanvas, onSelectNode]);

  const tidyOrUntidy = useCallback(() => {
    commitCanvas(hasPreTidySnapshot ? restoreUntidyPositions(canvas) : applyTidyWithSnapshot(canvas));
  }, [canvas, hasPreTidySnapshot, commitCanvas]);

  const toggleEdgeStyle = useCallback((edgeId: string) => {
    commitCanvas({
      ...canvas,
      edges: canvas.edges.map((e) =>
        e.id === edgeId ? { ...e, data: { ...e.data, style: e.data?.style === "dotted" ? "solid" : "dotted" } } : e,
      ),
    });
  }, [canvas, commitCanvas]);

  const updateEdgeLabel = useCallback((edgeId: string, label: string) => {
    commitCanvas({
      ...canvas,
      edges: canvas.edges.map((e) =>
        e.id === edgeId ? { ...e, data: { style: e.data?.style ?? "solid", label: label || undefined } } : e,
      ),
    });
  }, [canvas, commitCanvas]);

  const reverseEdge = useCallback((edgeId: string) => commitCanvas(reverseCanvasEdge(canvas, edgeId)), [canvas, commitCanvas]);
  const deleteEdge = useCallback((edgeId: string) => commitCanvas({ ...canvas, edges: canvas.edges.filter((e) => e.id !== edgeId) }), [canvas, commitCanvas]);

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (!canUndo(prev)) return prev;
      const next = undoHistory(prev);
      onChange(next.present);
      return next;
    });
  }, [onChange]);

  const redo = useCallback(() => {
    setHistory((prev) => {
      if (!canRedo(prev)) return prev;
      const next = redoHistory(prev);
      onChange(next.present);
      return next;
    });
  }, [onChange]);

  useEffect(() => {
    if (!canEdit) return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canEdit, undo, redo]);

  return {
    canvas, hasPreTidySnapshot, canUndo: canUndo(history), canRedo: canRedo(history),
    commitCanvas, setTransientNodes, replaceFromRemote, addNode, addNodeAt, addStickyAt, addSketchAt, addStickerAt,
    sproutNode, updateNode, duplicateNode, promoteSticky, toggleNodeDone, setNodeStatus, toggleTask, addTask, deleteTask, deleteNode,
    tidyOrUntidy, toggleEdgeStyle, updateEdgeLabel, reverseEdge, deleteEdge, undo, redo,
  };
}
