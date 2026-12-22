import {
  CANVAS_HANDLE_IDS,
  CANVAS_NODE_COLORS,
  type CanvasData,
  type CanvasEdge,
  type CanvasHandleId,
  type CanvasNode,
  type CanvasNodeColor,
  type CanvasNodeData,
} from "@/lib/schemas/canvas";
import {
  NODE_PRIORITIES,
  NODE_STATUSES,
  calculateRoadmapProgress,
  type ConnectorStyle,
  type NodePriority,
  type NodeStatus,
  type RoadmapProgress,
} from "@/lib/roadmap-utils";

export interface CanvasColorMeta {
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  swatchClass: string;
  cssVar: string;
  borderCssVar: string;
}

export const CANVAS_COLOR_META: Record<CanvasNodeColor, CanvasColorMeta> = {
  cream: {
    label: "Cream",
    bgClass: "bg-sketch-cream",
    textClass: "text-sketch-cream-fg",
    borderClass: "border-sketch-cream-border",
    swatchClass: "bg-sketch-cream border-sketch-cream-border",
    cssVar: "var(--sketch-cream)",
    borderCssVar: "var(--sketch-cream-border)",
  },
  butter: {
    label: "Butter",
    bgClass: "bg-sketch-butter",
    textClass: "text-sketch-butter-fg",
    borderClass: "border-sketch-butter-border",
    swatchClass: "bg-sketch-butter border-sketch-butter-border",
    cssVar: "var(--sketch-butter)",
    borderCssVar: "var(--sketch-butter-border)",
  },
  mint: {
    label: "Mint",
    bgClass: "bg-sketch-mint",
    textClass: "text-sketch-mint-fg",
    borderClass: "border-sketch-mint-border",
    swatchClass: "bg-sketch-mint border-sketch-mint-border",
    cssVar: "var(--sketch-mint)",
    borderCssVar: "var(--sketch-mint-border)",
  },
  sky: {
    label: "Sky",
    bgClass: "bg-sketch-sky",
    textClass: "text-sketch-sky-fg",
    borderClass: "border-sketch-sky-border",
    swatchClass: "bg-sketch-sky border-sketch-sky-border",
    cssVar: "var(--sketch-sky)",
    borderCssVar: "var(--sketch-sky-border)",
  },
  lavender: {
    label: "Lavender",
    bgClass: "bg-sketch-lavender",
    textClass: "text-sketch-lavender-fg",
    borderClass: "border-sketch-lavender-border",
    swatchClass: "bg-sketch-lavender border-sketch-lavender-border",
    cssVar: "var(--sketch-lavender)",
    borderCssVar: "var(--sketch-lavender-border)",
  },
  rose: {
    label: "Rose",
    bgClass: "bg-sketch-rose",
    textClass: "text-sketch-rose-fg",
    borderClass: "border-sketch-rose-border",
    swatchClass: "bg-sketch-rose border-sketch-rose-border",
    cssVar: "var(--sketch-rose)",
    borderCssVar: "var(--sketch-rose-border)",
  },
};

export function getColorForPriority(
  priority: NodePriority,
  isMilestone: boolean,
): CanvasNodeColor {
  if (priority === "alternative") return "butter";
  if (priority === "anytime") return "sky";
  return isMilestone ? "cream" : "mint";
}

/**
 * Deterministic positive 32-bit FNV-1a seed from a node or edge ID so `roughjs`
 * strokes stay completely stable during pan, zoom, and dragging.
 */
export function hashStringToSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.max(1, (hash >>> 0) % 2_147_483_647);
}

export function getOppositeHandle(handle: CanvasHandleId): CanvasHandleId {
  switch (handle) {
    case "top":
      return "bottom";
    case "bottom":
      return "top";
    case "left":
      return "right";
    case "right":
      return "left";
  }
}

export function createCanvasId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

const DIRECTION_OFFSETS: Record<CanvasHandleId, { dx: number; dy: number }> = {
  top: { dx: 0, dy: -160 },
  bottom: { dx: 0, dy: 160 },
  left: { dx: -300, dy: 0 },
  right: { dx: 300, dy: 0 },
};

const COLLISION_THRESHOLD_X = 180;
const COLLISION_THRESHOLD_Y = 85;

function hasCollision(
  nodes: ReadonlyArray<CanvasNode>,
  x: number,
  y: number,
): boolean {
  return nodes.some(
    (node) =>
      Math.abs(node.position.x - x) < COLLISION_THRESHOLD_X &&
      Math.abs(node.position.y - y) < COLLISION_THRESHOLD_Y,
  );
}

export interface SpawnNodeOptions {
  nodeId?: string;
  edgeId?: string;
  title?: string;
  color?: CanvasNodeColor;
  style?: ConnectorStyle;
  priority?: NodePriority;
  isMilestone?: boolean;
}

export interface SpawnNodeResult {
  canvas: CanvasData;
  newNode: CanvasNode;
  newEdge: CanvasEdge;
}

/**
 * Pure 4-direction quick sprout helper. Spawns a connected node relative to
 * `sourceNodeId` in the requested direction (`top`, `right`, `bottom`, `left`),
 * nudging vertically/horizontally if another node already occupies that slot.
 */
export function spawnNodeInDirection(
  canvas: CanvasData,
  sourceNodeId: string,
  direction: CanvasHandleId,
  options: SpawnNodeOptions = {},
): SpawnNodeResult | null {
  const source = canvas.nodes.find((node) => node.id === sourceNodeId);
  if (!source) return null;

  const offset = DIRECTION_OFFSETS[direction];
  let x = source.position.x + offset.dx;
  let y = source.position.y + offset.dy;

  const isHorizontal = direction === "left" || direction === "right";
  let attempts = 0;
  while (hasCollision(canvas.nodes, x, y) && attempts < 12) {
    if (isHorizontal) {
      y += 120;
    } else {
      x += 260;
    }
    attempts += 1;
  }

  const newNodeId = options.nodeId ?? createCanvasId("n");
  const newEdgeId = options.edgeId ?? createCanvasId("e");
  const isMilestone =
    options.isMilestone ?? (direction === "bottom" || direction === "top");
  const priority = options.priority ?? "core";
  const color =
    options.color ??
    (source.data.color === "cream"
      ? getColorForPriority(priority, isMilestone)
      : source.data.color);

  const data: CanvasNodeData = {
    title: options.title ?? (isMilestone ? "New Milestone" : "New Idea"),
    status: "pending",
    priority,
    color,
    dueDate: null,
    notesMd: "",
    tasks: [],
    links: [],
    isMilestone,
  };

  const newNode: CanvasNode = {
    id: newNodeId,
    type: "sketch",
    position: { x, y },
    data,
  };

  const newEdge: CanvasEdge = {
    id: newEdgeId,
    source: source.id,
    target: newNodeId,
    sourceHandle: direction,
    targetHandle: getOppositeHandle(direction),
    type: "sketch",
    data: { style: options.style ?? "solid" },
  };

  return {
    canvas: {
      ...canvas,
      nodes: [...canvas.nodes, newNode],
      edges: [...canvas.edges, newEdge],
    },
    newNode,
    newEdge,
  };
}

/**
 * Pure deterministic Auto-Tidy layout. Arranges milestone spine nodes vertically
 * along `x = 0` and fans left/right connected branch nodes out cleanly without
 * overlaps. Detached nodes are placed in a tidy row below the spine.
 */
export function autoTidyCanvasLayout(canvas: CanvasData): CanvasData {
  if (canvas.nodes.length <= 1) {
    return canvas.nodes.length === 1
      ? {
          ...canvas,
          nodes: [{ ...canvas.nodes[0], position: { x: 0, y: 0 } }],
        }
      : canvas;
  }

  const nodeMap = new Map(canvas.nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, CanvasEdge[]>();
  const incomingCount = new Map<string, number>();

  for (const node of canvas.nodes) {
    outgoing.set(node.id, []);
    incomingCount.set(node.id, 0);
  }
  for (const edge of canvas.edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) continue;
    outgoing.get(edge.source)!.push(edge);
    incomingCount.set(edge.target, (incomingCount.get(edge.target) ?? 0) + 1);
  }

  // Spine candidates: explicit milestones first, else nodes with 0 incoming edges.
  const placed = new Map<string, { x: number; y: number }>();
  const explicitMilestones = canvas.nodes.filter((n) => n.data.isMilestone);
  const roots =
    explicitMilestones.length > 0
      ? explicitMilestones.slice().sort((a, b) => a.position.y - b.position.y)
      : canvas.nodes
          .filter((n) => (incomingCount.get(n.id) ?? 0) === 0)
          .sort((a, b) => a.position.y - b.position.y);

  const spineIds = new Set(roots.map((r) => r.id));
  const ROW_STEP = 190;
  const BRANCH_OFFSET_X = 330;
  const BRANCH_STEP_Y = 120;

  let currentY = 0;
  for (const root of roots) {
    placed.set(root.id, { x: 0, y: currentY });

    const branchEdges = (outgoing.get(root.id) ?? []).filter(
      (e) => !spineIds.has(e.target) && !placed.has(e.target),
    );
    let leftIdx = 0;
    let rightIdx = 0;

    for (const edge of branchEdges) {
      const targetNode = nodeMap.get(edge.target);
      if (!targetNode) continue;

      const preferLeft =
        edge.sourceHandle === "left" ||
        (edge.sourceHandle !== "right" && targetNode.position.x < root.position.x);

      if (preferLeft) {
        placed.set(targetNode.id, {
          x: -BRANCH_OFFSET_X,
          y: currentY + leftIdx * BRANCH_STEP_Y,
        });
        leftIdx += 1;
      } else {
        placed.set(targetNode.id, {
          x: BRANCH_OFFSET_X,
          y: currentY + rightIdx * BRANCH_STEP_Y,
        });
        rightIdx += 1;
      }
    }

    const extraRows = Math.max(0, Math.max(leftIdx, rightIdx) - 1);
    currentY += ROW_STEP + extraRows * 90;
  }

  // Place any remaining nested/unreached nodes in a clean 3-column shelf below.
  const remaining = canvas.nodes
    .filter((n) => !placed.has(n.id))
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);

  remaining.forEach((node, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    placed.set(node.id, {
      x: (col - 1) * BRANCH_OFFSET_X,
      y: currentY + 40 + row * 140,
    });
  });

  return {
    ...canvas,
    nodes: canvas.nodes.map((node) => ({
      ...node,
      position: placed.get(node.id) ?? node.position,
    })),
  };
}

/**
 * Pure immutable Undo/Redo history helpers (`Ctrl+Z` / `Ctrl+Y`).
 */
export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createHistoryState<T>(initial: T): HistoryState<T> {
  return { past: [], present: initial, future: [] };
}

export function pushHistory<T>(
  state: HistoryState<T>,
  next: T,
  maxPast = 50,
): HistoryState<T> {
  const nextPast = [...state.past, state.present];
  const boundedPast =
    nextPast.length > maxPast
      ? nextPast.slice(nextPast.length - maxPast)
      : nextPast;
  return {
    past: boundedPast,
    present: next,
    future: [],
  };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  };
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0;
}

export function calculateCanvasProgress(
  nodes: ReadonlyArray<{ data: { status: string } }>,
): RoadmapProgress {
  return calculateRoadmapProgress(nodes.map((node) => ({ status: node.data.status })));
}

function toFiniteNumber(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && raw.trim() !== "") {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function normalizeHandleId(raw: unknown): CanvasHandleId | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/-t$/, "");
  return (CANVAS_HANDLE_IDS as readonly string[]).includes(cleaned)
    ? (cleaned as CanvasHandleId)
    : null;
}

function inferHandlesFromPositions(
  source: CanvasNode,
  target: CanvasNode,
): { sourceHandle: CanvasHandleId; targetHandle: CanvasHandleId } {
  const dx = target.position.x - source.position.x;
  const dy = target.position.y - source.position.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: "right", targetHandle: "left" }
      : { sourceHandle: "left", targetHandle: "right" };
  }
  return dy >= 0
    ? { sourceHandle: "bottom", targetHandle: "top" }
    : { sourceHandle: "top", targetHandle: "bottom" };
}

/**
 * Defensive sanitizer for any loaded `canvas_data` JSONB.
 * - Coerces missing / string / NaN / Infinity positions to spaced coordinates
 * - Forces valid `type: "sketch"` on every node and edge
 * - Drops broken/orphan edges whose source or target node ID does not exist
 * - Normalizes missing or invalid handle IDs based on relative node coordinates
 */
export function sanitizeCanvasData(raw: unknown): CanvasData {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { nodes: [], edges: [] };
  }

  const record = raw as { nodes?: unknown; edges?: unknown; viewport?: unknown };
  const rawNodes = Array.isArray(record.nodes) ? record.nodes : [];
  const rawEdges = Array.isArray(record.edges) ? record.edges : [];

  const nodes: CanvasNode[] = [];
  const nodeMap = new Map<string, CanvasNode>();

  rawNodes.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const n = item as Record<string, unknown>;
    const rawId = typeof n.id === "string" && n.id.trim() ? n.id.trim() : `n-auto-${index}`;
    if (nodeMap.has(rawId)) return;

    const pos =
      n.position && typeof n.position === "object" && !Array.isArray(n.position)
        ? (n.position as Record<string, unknown>)
        : {};
    const parsedX = toFiniteNumber(pos.x);
    const parsedY = toFiniteNumber(pos.y);
    const fallbackX = (index % 3) * 320;
    const fallbackY = Math.floor(index / 3) * 180;

    const rawData =
      n.data && typeof n.data === "object" && !Array.isArray(n.data)
        ? (n.data as Record<string, unknown>)
        : {};

    const title =
      typeof rawData.title === "string" && rawData.title.trim()
        ? rawData.title.trim().slice(0, 140)
        : "Untitled Node";
    const status = (NODE_STATUSES as readonly string[]).includes(
      String(rawData.status),
    )
      ? (rawData.status as NodeStatus)
      : "pending";
    const priority = (NODE_PRIORITIES as readonly string[]).includes(
      String(rawData.priority),
    )
      ? (rawData.priority as NodePriority)
      : "core";
    const color = (CANVAS_NODE_COLORS as readonly string[]).includes(
      String(rawData.color),
    )
      ? (rawData.color as CanvasNodeColor)
      : "cream";
    const dueDate =
      typeof rawData.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawData.dueDate)
        ? rawData.dueDate
        : null;
    const notesMd =
      typeof rawData.notesMd === "string" ? rawData.notesMd.slice(0, 20000) : "";

    const tasks = Array.isArray(rawData.tasks)
      ? rawData.tasks
          .filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === "object")
          .map((t, tIdx) => ({
            id: typeof t.id === "string" && t.id.trim() ? t.id.trim() : `${rawId}-t${tIdx}`,
            title:
              typeof t.title === "string" && t.title.trim()
                ? t.title.trim().slice(0, 200)
                : "Task",
            isCompleted: Boolean(t.isCompleted),
          }))
      : [];

    const links = Array.isArray(rawData.links)
      ? rawData.links
          .filter(
            (l): l is Record<string, unknown> =>
              Boolean(l) &&
              typeof l === "object" &&
              typeof (l as Record<string, unknown>).url === "string" &&
              /^https?:\/\//i.test(String((l as Record<string, unknown>).url)),
          )
          .map((l, lIdx) => ({
            id: typeof l.id === "string" && l.id.trim() ? l.id.trim() : `${rawId}-l${lIdx}`,
            title:
              typeof l.title === "string" && l.title.trim()
                ? l.title.trim().slice(0, 120)
                : "Link",
            url: String(l.url),
          }))
      : [];

    const cleanNode: CanvasNode = {
      id: rawId,
      type: "sketch",
      position: {
        x: parsedX ?? fallbackX,
        y: parsedY ?? fallbackY,
      },
      data: {
        title,
        status,
        priority,
        color,
        dueDate,
        notesMd,
        tasks,
        links,
        isMilestone: typeof rawData.isMilestone === "boolean" ? rawData.isMilestone : undefined,
      },
    };

    nodes.push(cleanNode);
    nodeMap.set(rawId, cleanNode);
  });

  const edges: CanvasEdge[] = [];
  const edgeIds = new Set<string>();

  rawEdges.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const e = item as Record<string, unknown>;
    const source = typeof e.source === "string" ? e.source.trim() : "";
    const target = typeof e.target === "string" ? e.target.trim() : "";
    if (!source || !target || source === target) return;

    const sourceNode = nodeMap.get(source);
    const targetNode = nodeMap.get(target);
    if (!sourceNode || !targetNode) return;

    const id =
      typeof e.id === "string" && e.id.trim()
        ? e.id.trim()
        : `e-${source}-${target}-${index}`;
    if (edgeIds.has(id)) return;
    edgeIds.add(id);

    const inferred = inferHandlesFromPositions(sourceNode, targetNode);
    const sourceHandle = normalizeHandleId(e.sourceHandle) ?? inferred.sourceHandle;
    const targetHandle = normalizeHandleId(e.targetHandle) ?? inferred.targetHandle;

    const edgeData =
      e.data && typeof e.data === "object" && !Array.isArray(e.data)
        ? (e.data as Record<string, unknown>)
        : {};
    const style: ConnectorStyle =
      edgeData.style === "dotted" ? "dotted" : "solid";
    const label =
      typeof edgeData.label === "string" ? edgeData.label.slice(0, 60) : undefined;

    edges.push({
      id,
      source,
      target,
      sourceHandle,
      targetHandle,
      type: "sketch",
      data: label ? { style, label } : { style },
    });
  });

  return { nodes, edges };
}
