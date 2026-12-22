"use client";

import { useCallback, useEffect, useState } from "react";
import {
  autoTidyCanvasLayout,
  canRedo,
  canUndo,
  createCanvasId,
  createHistoryState,
  pushHistory,
  redoHistory,
  spawnNodeInDirection,
  undoHistory,
} from "@/lib/canvas-utils";
import type {
  CanvasData,
  CanvasHandleId,
  CanvasNode,
  CanvasNodeData,
} from "@/lib/schemas/canvas";

interface UseCanvasHistoryOptions {
  initialCanvas: CanvasData;
  canEdit: boolean;
  onChange: (snapshot: CanvasData) => void;
  onSelectNode: (nodeId: string | null) => void;
}

export function useCanvasHistory({
  initialCanvas,
  canEdit,
  onChange,
  onSelectNode,
}: UseCanvasHistoryOptions) {
  const [history, setHistory] = useState(() => createHistoryState(initialCanvas));
  const canvas = history.present;

  const commitCanvas = useCallback(
    (next: CanvasData) => {
      setHistory((prev) => pushHistory(prev, next));
      onChange(next);
    },
    [onChange],
  );

  const setTransientNodes = useCallback((nextNodes: CanvasNode[]) => {
    setHistory((prev) => ({
      ...prev,
      present: { ...prev.present, nodes: nextNodes },
    }));
  }, []);

  const addNode = useCallback(() => {
    const idx = canvas.nodes.length;
    const newNode: CanvasNode = {
      id: createCanvasId("n"),
      type: "sketch",
      position: { x: (idx % 3) * 60 - 60, y: idx * 80 },
      data: {
        title: idx === 0 ? "Start Here" : "New Milestone",
        status: "pending",
        priority: "core",
        color: idx === 0 ? "butter" : "cream",
        dueDate: null,
        notesMd: "",
        tasks: [],
        links: [],
        isMilestone: true,
      },
    };
    commitCanvas({ ...canvas, nodes: [...canvas.nodes, newNode] });
    onSelectNode(newNode.id);
  }, [canvas, commitCanvas, onSelectNode]);

  const sproutNode = useCallback(
    (sourceNodeId: string, direction: CanvasHandleId) => {
      const result = spawnNodeInDirection(canvas, sourceNodeId, direction);
      if (!result) return;
      commitCanvas(result.canvas);
      onSelectNode(result.newNode.id);
    },
    [canvas, commitCanvas, onSelectNode],
  );

  const updateNode = useCallback(
    (nodeId: string, patch: Partial<CanvasNodeData>) => {
      commitCanvas({
        ...canvas,
        nodes: canvas.nodes.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n,
        ),
      });
    },
    [canvas, commitCanvas],
  );

  const toggleNodeDone = useCallback(
    (nodeId: string) => {
      const target = canvas.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      updateNode(nodeId, {
        status: target.data.status === "done" ? "pending" : "done",
      });
    },
    [canvas.nodes, updateNode],
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      commitCanvas({
        ...canvas,
        nodes: canvas.nodes.filter((n) => n.id !== nodeId),
        edges: canvas.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      });
      onSelectNode(null);
    },
    [canvas, commitCanvas, onSelectNode],
  );

  const autoTidy = useCallback(() => {
    commitCanvas(autoTidyCanvasLayout(canvas));
  }, [canvas, commitCanvas]);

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
    canvas,
    canUndo: canUndo(history),
    canRedo: canRedo(history),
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
  };
}
