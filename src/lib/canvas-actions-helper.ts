import { createCanvasId, getOppositeHandle, getSeededRotation } from "@/lib/canvas-utils";
import type { CanvasData, CanvasEdge, CanvasNode } from "@/lib/schemas/canvas";

/**
 * Duplicates any canvas node/sticky/sticker/sketchCard offset slightly so the
 * copy never hides behind the original.
 */
export function duplicateCanvasNode(
  canvas: CanvasData,
  nodeId: string,
): { canvas: CanvasData; duplicated: CanvasNode } | null {
  const source = canvas.nodes.find((n) => n.id === nodeId);
  if (!source) return null;

  const newId = createCanvasId(source.data.kind === "stickyNote" ? "sticky" : "n");
  const duplicated: CanvasNode = {
    ...source,
    id: newId,
    position: {
      x: source.position.x + 36,
      y: source.position.y + 36,
    },
    data: {
      ...source.data,
      tasks: source.data.tasks.map((t, idx) => ({ ...t, id: `${newId}-t${idx}` })),
      links: source.data.links.map((l, idx) => ({ ...l, id: `${newId}-l${idx}` })),
      rotationDeg:
        source.data.kind === "stickyNote" && !source.data.isPinnedStraight
          ? getSeededRotation(newId, 3)
          : source.data.rotationDeg,
      sketch: source.data.sketch
        ? {
            ...source.data.sketch,
            strokes: source.data.sketch.strokes.map((s) => ({
              ...s,
              points: s.points.map(([px, py]) => [px, py] as [number, number]),
            })),
          }
        : undefined,
    },
  };

  return {
    canvas: {
      ...canvas,
      nodes: [...canvas.nodes, duplicated],
    },
    duplicated,
  };
}

/**
 * Reverses an edge's direction (`source <-> target` and `sourceHandle <-> targetHandle`).
 */
export function reverseCanvasEdge(canvas: CanvasData, edgeId: string): CanvasData {
  return {
    ...canvas,
    edges: canvas.edges.map((edge) => {
      if (edge.id !== edgeId) return edge;
      return {
        ...edge,
        source: edge.target,
        target: edge.source,
        sourceHandle: edge.targetHandle ?? (edge.sourceHandle ? getOppositeHandle(edge.sourceHandle) : "top"),
        targetHandle: edge.sourceHandle ?? (edge.targetHandle ? getOppositeHandle(edge.targetHandle) : "bottom"),
      };
    }),
  };
}

/**
 * Computes the set of node IDs connected to `rootNodeId` (direct neighbors +
 * transitive branch descendants) for Focus / Zen Mode spotlighting.
 */
export function getFocusedBranchIds(
  edges: ReadonlyArray<CanvasEdge>,
  rootNodeId: string,
): Set<string> {
  const focused = new Set<string>([rootNodeId]);
  const queue = [rootNodeId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of edges) {
      if (edge.source === current && !focused.has(edge.target)) {
        focused.add(edge.target);
        queue.push(edge.target);
      } else if (edge.target === current && !focused.has(edge.source) && current === rootNodeId) {
        // Also keep immediate parent visible for context
        focused.add(edge.source);
      }
    }
  }
  return focused;
}
