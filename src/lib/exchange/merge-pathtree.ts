import { getNodeKind, isRoadmapNode } from "@/lib/canvas-utils";
import type { CanvasData, CanvasLink, CanvasNode, CanvasTask } from "@/lib/schemas/canvas";

export interface SmartMergeDiff {
  added: number;
  updated: number;
  stickiesAdded: number;
  edgesAdded: number;
  warnings: string[];
}

export interface SmartMergeResult {
  canvas: CanvasData;
  diff: SmartMergeDiff;
}

const normalizeTitle = (title: string) => title.trim().toLowerCase().replace(/\s+/g, " ");

function mergeTasks(local: CanvasTask[], incoming: CanvasTask[]): CanvasTask[] {
  const byTitle = new Map<string, CanvasTask>();
  for (const task of local) {
    byTitle.set(normalizeTitle(task.title), task);
  }
  const merged = local.map((t) => ({ ...t }));
  for (const inc of incoming) {
    const key = normalizeTitle(inc.title);
    const existing = byTitle.get(key);
    if (existing) {
      // Preserve local completion state so AI reviews never wipe checked-off progress
      continue;
    }
    merged.push({ ...inc });
    byTitle.set(key, inc);
  }
  return merged;
}

function mergeLinks(local: CanvasLink[], incoming: CanvasLink[]): CanvasLink[] {
  const seenUrls = new Set(local.map((l) => l.url.toLowerCase()));
  const merged = [...local];
  for (const inc of incoming) {
    if (seenUrls.has(inc.url.toLowerCase())) continue;
    merged.push({ ...inc });
    seenUrls.add(inc.url.toLowerCase());
  }
  return merged;
}

/**
 * Pure Smart Merge: merges an incoming compiled `CanvasData` into the existing
 * roadmap while preserving:
 * - Local `{ x, y }` coordinates & `preTidyPositions`
 * - Local `sketchCard` drawings & stickers
 * - Checked-off checklist tasks and `done` / `in_progress` progress
 */
export function smartMergePathtreeCanvas(
  existing: CanvasData,
  incoming: CanvasData,
  incomingWarnings: string[] = [],
): SmartMergeResult {
  const warnings = [...incomingWarnings];
  const localById = new Map<string, CanvasNode>(existing.nodes.map((n) => [n.id, n]));
  const localByTitle = new Map<string, CanvasNode>();
  for (const node of existing.nodes) {
    const key = `${getNodeKind(node)}:${normalizeTitle(node.data.title)}`;
    if (!localByTitle.has(key)) localByTitle.set(key, node);
  }

  const nextNodes = existing.nodes.map((n) => ({
    ...n,
    data: { ...n.data, tasks: [...n.data.tasks], links: [...n.data.links] },
  }));
  const nextIndexById = new Map<string, number>(nextNodes.map((n, i) => [n.id, i]));
  const incomingToResolvedId = new Map<string, string>();

  let added = 0;
  let updated = 0;
  let stickiesAdded = 0;

  for (const inc of incoming.nodes) {
    const kind = getNodeKind(inc);
    const titleKey = `${kind}:${normalizeTitle(inc.data.title)}`;
    const matched = localById.get(inc.id) ?? localByTitle.get(titleKey);

    if (matched) {
      incomingToResolvedId.set(inc.id, matched.id);
      const idx = nextIndexById.get(matched.id);
      if (idx === undefined) continue;
      const cur = nextNodes[idx];

      // Preserve local position, sketch strokes, completed status, and completed tasks
      const keepStatus =
        cur.data.status === "done" || cur.data.status === "in_progress"
          ? cur.data.status
          : inc.data.status;

      const mergedNotes =
        inc.data.notesMd.trim() && !cur.data.notesMd.includes(inc.data.notesMd.trim())
          ? cur.data.notesMd.trim()
            ? `${cur.data.notesMd.trim()}\n\n${inc.data.notesMd.trim()}`
            : inc.data.notesMd.trim()
          : cur.data.notesMd;

      nextNodes[idx] = {
        ...cur,
        data: {
          ...cur.data,
          status: keepStatus,
          priority: cur.data.priority ?? inc.data.priority,
          dueDate: cur.data.dueDate ?? inc.data.dueDate,
          notesMd: mergedNotes,
          tasks: mergeTasks(cur.data.tasks, inc.data.tasks),
          links: mergeLinks(cur.data.links, inc.data.links),
          stampKey: cur.data.stampKey ?? inc.data.stampKey,
          sketch: cur.data.sketch ?? inc.data.sketch,
        },
      };
      updated += 1;
      continue;
    }

    // Offset newly appended nodes cleanly away from existing overlapping coordinates
    let pos = { ...inc.position };
    if (nextNodes.some((n) => Math.abs(n.position.x - pos.x) < 140 && Math.abs(n.position.y - pos.y) < 70)) {
      const maxY = nextNodes.reduce((acc, n) => Math.max(acc, n.position.y), 0);
      pos = { x: inc.position.x, y: maxY + 170 };
    }

    const newNode: CanvasNode = {
      ...inc,
      id: localById.has(inc.id) ? `${inc.id}-new` : inc.id,
      position: pos,
    };
    incomingToResolvedId.set(inc.id, newNode.id);
    nextIndexById.set(newNode.id, nextNodes.length);
    nextNodes.push(newNode);
    if (kind === "stickyNote") stickiesAdded += 1;
    else if (isRoadmapNode(newNode)) added += 1;
    else added += 1;
  }

  // Merge edges without duplicates
  const existingEdgeKeys = new Set(existing.edges.map((e) => `${e.source}->${e.target}`));
  const nextEdges = [...existing.edges];
  let edgesAdded = 0;

  for (const edge of incoming.edges) {
    const resolvedSource = incomingToResolvedId.get(edge.source) ?? edge.source;
    const resolvedTarget = incomingToResolvedId.get(edge.target) ?? edge.target;
    if (resolvedSource === resolvedTarget) continue;
    if (!nextIndexById.has(resolvedSource) || !nextIndexById.has(resolvedTarget)) continue;
    const key = `${resolvedSource}->${resolvedTarget}`;
    if (existingEdgeKeys.has(key)) continue;
    existingEdgeKeys.add(key);

    nextEdges.push({
      ...edge,
      id: existing.edges.some((e) => e.id === edge.id) ? `${edge.id}-m${edgesAdded}` : edge.id,
      source: resolvedSource,
      target: resolvedTarget,
    });
    edgesAdded += 1;
  }

  return {
    canvas: {
      nodes: nextNodes,
      edges: nextEdges,
      meta: existing.meta ?? { preTidyPositions: null },
    },
    diff: { added, updated, stickiesAdded, edgesAdded, warnings },
  };
}
