import { hashStringToSeed } from "@/lib/canvas-utils";
import type { CanvasData, CanvasEdge, CanvasNode } from "@/lib/schemas/canvas";

export const REMOTE_CURSOR_TTL_MS = 5_000;

export interface CursorColorToken {
  bgClass: string;
  textClass: string;
  fillCssVar: string;
  ringClass: string;
}

export const CURSOR_COLOR_TOKENS: readonly CursorColorToken[] = [
  { bgClass: "bg-sketch-sky", textClass: "text-sketch-sky-fg", fillCssVar: "var(--sketch-sky-border)", ringClass: "ring-sketch-sky-border" },
  { bgClass: "bg-sketch-mint", textClass: "text-sketch-mint-fg", fillCssVar: "var(--sketch-mint-border)", ringClass: "ring-sketch-mint-border" },
  { bgClass: "bg-sketch-lavender", textClass: "text-sketch-lavender-fg", fillCssVar: "var(--sketch-lavender-border)", ringClass: "ring-sketch-lavender-border" },
  { bgClass: "bg-sketch-rose", textClass: "text-sketch-rose-fg", fillCssVar: "var(--sketch-rose-border)", ringClass: "ring-sketch-rose-border" },
  { bgClass: "bg-sketch-butter", textClass: "text-sketch-butter-fg", fillCssVar: "var(--sketch-butter-border)", ringClass: "ring-sketch-butter-border" },
];

export function getCursorColorSlot(userId: string): number {
  return hashStringToSeed(userId) % CURSOR_COLOR_TOKENS.length;
}

export function getCursorColorToken(slot: number): CursorColorToken {
  const safeIdx = Math.abs(Math.floor(slot)) % CURSOR_COLOR_TOKENS.length;
  return CURSOR_COLOR_TOKENS[safeIdx];
}

/**
 * Turns an email or display string into a short, friendly first-name label
 * without exposing full email addresses to collaborators.
 */
export function getShortDisplayName(rawEmailOrName?: string | null): string {
  if (!rawEmailOrName) return "Teammate";
  const local = rawEmailOrName.split("@")[0]?.trim() ?? "";
  const firstToken = local.split(/[._\-\s+]+/).find((part) => part.length > 0) ?? "";
  const safe = firstToken.replace(/[^a-zA-Z0-9]/g, "").slice(0, 18);
  if (!safe) return "Teammate";
  return safe[0].toUpperCase() + safe.slice(1).toLowerCase();
}

export function getInitials(displayName: string): string {
  const cleaned = displayName.trim().replace(/[^a-zA-Z0-9]/g, "");
  return (cleaned.slice(0, 2) || "T").toUpperCase();
}

function stableNodeKey(node: CanvasNode): string {
  return JSON.stringify({ p: node.position, d: node.data });
}

function stableEdgeKey(edge: CanvasEdge): string {
  return JSON.stringify({
    s: edge.source,
    t: edge.target,
    sh: edge.sourceHandle ?? null,
    th: edge.targetHandle ?? null,
    d: edge.data ?? { style: "solid" },
  });
}

export interface MergeRemoteOptions {
  isLocalDirty: boolean;
  activeNodeId?: string | null;
  baseline?: CanvasData | null;
}

export interface MergeRemoteResult {
  merged: CanvasData;
  mode: "applied" | "merged" | "conflict";
  changedCount: number;
}

/**
 * Non-destructive node-level sync merger for live collaboration:
 * - When idle (`!isLocalDirty && !activeNodeId`): adopt `remote` cleanly (`"applied"`).
 * - When editing/dirty: keep the user's active/dirty nodes intact while pulling
 *   remote updates to *other* nodes, newly added remote stickies/nodes, and edges (`"merged"`).
 * - If the exact same node being actively edited also changed remotely compared
 *   to `baseline`, return `"conflict"` so the UI queues a calm review pill.
 */
export function mergeRemoteCanvas(
  local: CanvasData,
  remote: CanvasData,
  options: MergeRemoteOptions,
): MergeRemoteResult {
  const { isLocalDirty, activeNodeId = null, baseline = null } = options;

  // Idle fast-path: adopt remote snapshot wholesale
  if (!isLocalDirty && !activeNodeId) {
    const localNodeMap = new Map(local.nodes.map((n) => [n.id, stableNodeKey(n)]));
    const localEdgeMap = new Map(local.edges.map((e) => [e.id, stableEdgeKey(e)]));
    let changed = 0;

    for (const rNode of remote.nodes) {
      if (localNodeMap.get(rNode.id) !== stableNodeKey(rNode)) changed += 1;
    }
    for (const lNode of local.nodes) {
      if (!remote.nodes.some((r) => r.id === lNode.id)) changed += 1;
    }
    for (const rEdge of remote.edges) {
      if (localEdgeMap.get(rEdge.id) !== stableEdgeKey(rEdge)) changed += 1;
    }
    for (const lEdge of local.edges) {
      if (!remote.edges.some((r) => r.id === lEdge.id)) changed += 1;
    }

    return { merged: remote, mode: "applied", changedCount: changed };
  }

  const remoteMap = new Map(remote.nodes.map((n) => [n.id, n]));
  const baseMap = new Map((baseline?.nodes ?? []).map((n) => [n.id, n]));

  let hasCollision = false;
  let changedCount = 0;
  const mergedNodes: CanvasNode[] = [];
  const handled = new Set<string>();

  for (const lNode of local.nodes) {
    handled.add(lNode.id);
    const rNode = remoteMap.get(lNode.id);
    if (!rNode) {
      // Keep local node if user is actively editing it or added it while dirty
      const existedInBase = baseMap.has(lNode.id);
      if (lNode.id === activeNodeId || !existedInBase || isLocalDirty) {
        mergedNodes.push(lNode);
      } else {
        changedCount += 1;
      }
      continue;
    }

    const lKey = stableNodeKey(lNode);
    const rKey = stableNodeKey(rNode);
    if (lKey === rKey) {
      mergedNodes.push(lNode);
      continue;
    }

    const baseNode = baseMap.get(lNode.id);
    const baseKey = baseNode ? stableNodeKey(baseNode) : null;
    const localChanged = baseKey !== null ? lKey !== baseKey : lNode.id === activeNodeId;
    const remoteChanged = baseKey !== null ? rKey !== baseKey : true;

    if (lNode.id === activeNodeId && remoteChanged) {
      hasCollision = true;
      mergedNodes.push(lNode);
      continue;
    }

    if (localChanged && remoteChanged) {
      hasCollision = true;
      mergedNodes.push(lNode);
      continue;
    }

    if (localChanged) {
      mergedNodes.push(lNode);
    } else {
      mergedNodes.push(rNode);
      changedCount += 1;
    }
  }

  // Pull newly added remote nodes/stickies that don't exist locally
  for (const rNode of remote.nodes) {
    if (handled.has(rNode.id)) continue;
    mergedNodes.push(rNode);
    changedCount += 1;
  }

  const aliveIds = new Set(mergedNodes.map((n) => n.id));
  const mergedEdges: CanvasEdge[] = [];
  const edgeIds = new Set<string>();

  for (const lEdge of local.edges) {
    if (!aliveIds.has(lEdge.source) || !aliveIds.has(lEdge.target)) continue;
    mergedEdges.push(lEdge);
    edgeIds.add(lEdge.id);
  }
  for (const rEdge of remote.edges) {
    if (edgeIds.has(rEdge.id)) continue;
    if (!aliveIds.has(rEdge.source) || !aliveIds.has(rEdge.target)) continue;
    mergedEdges.push(rEdge);
    changedCount += 1;
  }

  const merged: CanvasData = {
    nodes: mergedNodes,
    edges: mergedEdges,
    meta: local.meta ?? remote.meta ?? { preTidyPositions: null },
  };

  return {
    merged,
    mode: hasCollision ? "conflict" : "merged",
    changedCount,
  };
}

export function shouldIgnoreBroadcastPing(params: {
  editedBy?: string | null;
  currentUserId?: string | null;
  updatedAt?: string | null;
  lastKnownUpdatedAt?: string | null;
}): boolean {
  if (params.currentUserId && params.editedBy === params.currentUserId) return true;
  if (params.updatedAt && params.lastKnownUpdatedAt && params.updatedAt <= params.lastKnownUpdatedAt) {
    return true;
  }
  return false;
}
