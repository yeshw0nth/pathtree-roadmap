import {
  CANVAS_HANDLE_IDS,
  CANVAS_NODE_COLORS,
  CANVAS_NODE_KINDS,
  MAX_SKETCH_POINTS_PER_STROKE,
  MAX_SKETCH_SERIALIZED_BYTES,
  MAX_SKETCH_STROKES,
  type CanvasData,
  type CanvasEdge,
  type CanvasHandleId,
  type CanvasMeta,
  type CanvasNode,
  type CanvasNodeColor,
  type CanvasNodeData,
  type CanvasNodeKind,
  type CanvasSketchData,
  type CanvasSketchStroke,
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
 * Resolves the semantic kind of any canvas node, staying 100% backwards-compatible
 * with legacy nodes created before `kind` existed.
 */
export function getNodeKind(node: Pick<CanvasNode, "data">): CanvasNodeKind {
  if (node.data.kind) return node.data.kind;
  return node.data.isMilestone ? "milestone" : "branch";
}

/**
 * Returns true ONLY for tracked roadmap nodes (`milestone` | `branch`).
 * Excludes decorative/scratch artifacts (`stickyNote`, `sketchCard`, `sticker`).
 */
export function isRoadmapNode(node: Pick<CanvasNode, "data">): boolean {
  const kind = getNodeKind(node);
  return kind === "milestone" || kind === "branch";
}

/**
 * Deterministic positive 32-bit FNV-1a seed from a node or edge ID so `roughjs`
 * and Looseleaf strokes stay completely stable during pan, zoom, and dragging.
 */
export function hashStringToSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.max(1, (hash >>> 0) % 2_147_483_647);
}

/**
 * Returns a subtle deterministic tilt in degrees (e.g., `-2.8` .. `+2.8`) for
 * sticky notes and stickers so they feel playfully placed on paper.
 */
export function getSeededRotation(id: string, maxAbsDeg = 3): number {
  const seed = hashStringToSeed(id);
  const ratio = ((seed % 2001) / 1000) - 1; // -1 .. +1
  return Math.round(ratio * maxAbsDeg * 10) / 10;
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

/**
 * Factory helpers for v3 Looseleaf paper artifacts.
 */
export function createStickyNode(
  position: { x: number; y: number },
  options: { id?: string; text?: string; color?: CanvasNodeColor } = {},
): CanvasNode {
  const id = options.id ?? createCanvasId("sticky");
  return {
    id,
    type: "sketch",
    position,
    data: {
      kind: "stickyNote",
      title: options.text?.trim() || "Quick note…",
      status: "pending",
      priority: "anytime",
      color: options.color ?? "butter",
      dueDate: null,
      notesMd: "",
      tasks: [],
      links: [],
      isMilestone: false,
      rotationDeg: getSeededRotation(id, 3),
      isPinnedStraight: false,
      stickerScale: 1,
    },
  };
}

export function createStickerNode(
  position: { x: number; y: number },
  stickerKey: string,
  options: { id?: string; scale?: number; label?: string } = {},
): CanvasNode {
  const id = options.id ?? createCanvasId("stk");
  return {
    id,
    type: "sketch",
    position,
    data: {
      kind: "sticker",
      title: options.label?.trim() || stickerKey,
      status: "pending",
      priority: "anytime",
      color: "cream",
      dueDate: null,
      notesMd: "",
      tasks: [],
      links: [],
      isMilestone: false,
      stickerKey,
      stickerScale: options.scale ?? 1,
      rotationDeg: getSeededRotation(id, 6),
      isPinnedStraight: false,
    },
  };
}

export function createSketchCardNode(
  position: { x: number; y: number },
  options: { id?: string; title?: string; color?: CanvasNodeColor } = {},
): CanvasNode {
  const id = options.id ?? createCanvasId("sk");
  return {
    id,
    type: "sketch",
    position,
    data: {
      kind: "sketchCard",
      title: options.title?.trim() || "Quick Sketch",
      status: "pending",
      priority: "anytime",
      color: options.color ?? "cream",
      dueDate: null,
      notesMd: "",
      tasks: [],
      links: [],
      isMilestone: false,
      rotationDeg: getSeededRotation(id, 1.5),
      isPinnedStraight: false,
      stickerScale: 1,
      sketch: { viewWidth: 260, viewHeight: 160, strokes: [] },
    },
  };
}

/**
 * Converts a `stickyNote` into a tracked roadmap node (`milestone` or `branch`).
 * Keeps its ID, position, and pastel color; splits multiline text cleanly into
 * `title` (first line) and `notesMd` (remaining lines); clears sticky rotation.
 */
export function promoteStickyToNode(
  canvas: CanvasData,
  stickyId: string,
  targetKind: "milestone" | "branch" = "branch",
): CanvasData {
  const target = canvas.nodes.find((n) => n.id === stickyId);
  if (!target || getNodeKind(target) !== "stickyNote") {
    return canvas;
  }

  const combinedText = [target.data.title, target.data.notesMd]
    .filter((s) => s.trim().length > 0)
    .join("\n");
  const lines = combinedText.split(/\r?\n/).map((line) => line.trim());
  const firstLine = (lines.find((line) => line.length > 0) ?? "Promoted Note").slice(
    0,
    140,
  );
  const restLines = lines.slice(lines.indexOf(firstLine) + 1).join("\n").trim();

  return {
    ...canvas,
    nodes: canvas.nodes.map((node) => {
      if (node.id !== stickyId) return node;
      return {
        ...node,
        data: {
          ...node.data,
          kind: targetKind,
          isMilestone: targetKind === "milestone",
          title: firstLine,
          notesMd: restLines,
          priority: targetKind === "milestone" ? "core" : node.data.priority,
          rotationDeg: 0,
          isPinnedStraight: true,
        },
      };
    }),
  };
}

const DIRECTION_OFFSETS: Record<CanvasHandleId, { dx: number; dy: number }> = {
  top: { dx: 0, dy: -160 },
  bottom: { dx: 0, dy: 160 },
  left: { dx: -300, dy: 0 },
  right: { dx: 300, dy: 0 },
};

function hasCollision(nodes: ReadonlyArray<CanvasNode>, x: number, y: number): boolean {
  return nodes.some(
    (node) => Math.abs(node.position.x - x) < 180 && Math.abs(node.position.y - y) < 85,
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
    if (isHorizontal) y += 120;
    else x += 260;
    attempts += 1;
  }

  const newNodeId = options.nodeId ?? createCanvasId("n");
  const newEdgeId = options.edgeId ?? createCanvasId("e");
  const isMilestone = options.isMilestone ?? (direction === "bottom" || direction === "top");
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
    kind: isMilestone ? "milestone" : "branch",
    rotationDeg: 0,
    isPinnedStraight: false,
    stickerScale: 1,
  };

  const newNode: CanvasNode = { id: newNodeId, type: "sketch", position: { x, y }, data };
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
 * Arranges ONLY roadmap nodes (`milestone` / `branch`) into a crisp central spine
 * with left/right branches, leaving `stickyNote`, `sketchCard`, and `sticker`
 * artifacts exactly where the user placed them.
 */
export function autoTidyCanvasLayout(canvas: CanvasData): CanvasData {
  const roadmapNodes = canvas.nodes.filter(isRoadmapNode);
  if (roadmapNodes.length <= 1) {
    return roadmapNodes.length === 1
      ? {
          ...canvas,
          nodes: canvas.nodes.map((node) =>
            node.id === roadmapNodes[0].id ? { ...node, position: { x: 0, y: 0 } } : node,
          ),
        }
      : canvas;
  }

  const nodeMap = new Map(roadmapNodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, CanvasEdge[]>();
  const incomingCount = new Map<string, number>();

  for (const node of roadmapNodes) {
    outgoing.set(node.id, []);
    incomingCount.set(node.id, 0);
  }
  for (const edge of canvas.edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) continue;
    outgoing.get(edge.source)!.push(edge);
    incomingCount.set(edge.target, (incomingCount.get(edge.target) ?? 0) + 1);
  }

  const placed = new Map<string, { x: number; y: number }>();
  const explicitMilestones = roadmapNodes.filter((n) => getNodeKind(n) === "milestone");
  const roots =
    explicitMilestones.length > 0
      ? explicitMilestones.slice().sort((a, b) => a.position.y - b.position.y)
      : roadmapNodes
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
        placed.set(targetNode.id, { x: -BRANCH_OFFSET_X, y: currentY + leftIdx * BRANCH_STEP_Y });
        leftIdx += 1;
      } else {
        placed.set(targetNode.id, { x: BRANCH_OFFSET_X, y: currentY + rightIdx * BRANCH_STEP_Y });
        rightIdx += 1;
      }
    }

    currentY += ROW_STEP + Math.max(0, Math.max(leftIdx, rightIdx) - 1) * 90;
  }

  const remaining = roadmapNodes
    .filter((n) => !placed.has(n.id))
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);

  remaining.forEach((node, idx) => {
    placed.set(node.id, {
      x: ((idx % 3) - 1) * BRANCH_OFFSET_X,
      y: currentY + 40 + Math.floor(idx / 3) * 140,
    });
  });

  const spineOrder = new Map(roots.map((r, i) => [r.id, i]));
  const updatedEdges = canvas.edges.map((edge) => {
    const sIdx = spineOrder.get(edge.source);
    const tIdx = spineOrder.get(edge.target);
    if (sIdx !== undefined && tIdx !== undefined && Math.abs(tIdx - sIdx) > 1) {
      const side: CanvasHandleId =
        edge.sourceHandle === "left" || edge.sourceHandle === "right"
          ? edge.sourceHandle
          : "left";
      return { ...edge, sourceHandle: side, targetHandle: side };
    }
    return edge;
  });

  return {
    ...canvas,
    nodes: canvas.nodes.map((node) => ({
      ...node,
      position: placed.get(node.id) ?? node.position,
    })),
    edges: updatedEdges,
  };
}

/**
 * Tidy with reversible snapshot: saves current `{ x, y }` coordinates of all
 * roadmap nodes (`milestone` / `branch`) into `meta.preTidyPositions` before
 * running auto-tidy. Free-placed stickies/stickers/sketches remain untouched.
 */
export function applyTidyWithSnapshot(canvas: CanvasData): CanvasData {
  const snapshot: Record<string, { x: number; y: number }> = {};
  for (const node of canvas.nodes) {
    if (isRoadmapNode(node)) {
      snapshot[node.id] = { x: node.position.x, y: node.position.y };
    }
  }
  const tidied = autoTidyCanvasLayout(canvas);
  return {
    ...tidied,
    meta: {
      ...(canvas.meta ?? { preTidyPositions: null }),
      preTidyPositions: snapshot,
    },
  };
}

/**
 * Untidy: restores ONLY `{ x, y }` for node IDs present in `meta.preTidyPositions`
 * and clears `preTidyPositions` back to `null`. Never overwrites edited titles,
 * notes, checklists, statuses, colors, or drops newly added nodes/edges.
 */
export function restoreUntidyPositions(canvas: CanvasData): CanvasData {
  const snapshot = canvas.meta?.preTidyPositions;
  if (!snapshot) return canvas;

  return {
    ...canvas,
    nodes: canvas.nodes.map((node) => {
      const saved = snapshot[node.id];
      if (!saved) return node;
      return {
        ...node,
        position: { x: saved.x, y: saved.y },
      };
    }),
    meta: {
      ...(canvas.meta ?? { preTidyPositions: null }),
      preTidyPositions: null,
    },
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
  return {
    past: nextPast.length > maxPast ? nextPast.slice(nextPast.length - maxPast) : nextPast,
    present: next,
    future: [],
  };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  return {
    past: state.past.slice(0, -1),
    present: state.past[state.past.length - 1],
    future: [state.present, ...state.future],
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  return {
    past: [...state.past, state.present],
    present: state.future[0],
    future: state.future.slice(1),
  };
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0;
}

/**
 * Completion rollup counting ONLY tracked roadmap nodes (`milestone` | `branch`).
 * Excludes `stickyNote`, `sketchCard`, and `sticker` artifacts.
 */
export function calculateCanvasProgress(
  nodes: ReadonlyArray<Pick<CanvasNode, "data">>,
): RoadmapProgress {
  const roadmapOnly = nodes.filter(isRoadmapNode);
  return calculateRoadmapProgress(roadmapOnly.map((node) => ({ status: node.data.status })));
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

function sanitizeArtKey(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 80 || !/^[a-z0-9-]+$/i.test(trimmed)) return undefined;
  return trimmed;
}

function sanitizeSketchData(raw: unknown): CanvasSketchData | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const s = raw as Record<string, unknown>;
  const viewWidth = Math.min(1000, Math.max(100, toFiniteNumber(s.viewWidth) ?? 260));
  const viewHeight = Math.min(800, Math.max(80, toFiniteNumber(s.viewHeight) ?? 160));
  const rawStrokes = Array.isArray(s.strokes) ? s.strokes.slice(0, MAX_SKETCH_STROKES) : [];
  const strokes: CanvasSketchStroke[] = [];

  for (const item of rawStrokes) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const st = item as Record<string, unknown>;
    const rawPts = Array.isArray(st.points) ? st.points.slice(0, MAX_SKETCH_POINTS_PER_STROKE) : [];
    const points: [number, number][] = [];
    for (const pt of rawPts) {
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const px = toFiniteNumber(pt[0]);
      const py = toFiniteNumber(pt[1]);
      if (px === null || py === null) continue;
      points.push([Math.min(2000, Math.max(-1000, px)), Math.min(2000, Math.max(-1000, py))]);
    }
    if (points.length === 0) continue;
    const color =
      typeof st.color === "string" && st.color.trim()
        ? st.color.trim().slice(0, 32)
        : "var(--ll-ink)";
    const width = Math.min(24, Math.max(0.5, toFiniteNumber(st.width) ?? 2.5));
    strokes.push({ color, width, points });
  }

  const candidate: CanvasSketchData = { viewWidth, viewHeight, strokes };
  if (JSON.stringify(candidate).length > MAX_SKETCH_SERIALIZED_BYTES) {
    return { viewWidth, viewHeight, strokes: [] };
  }
  return candidate;
}

function sanitizeMeta(raw: unknown): CanvasMeta {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { preTidyPositions: null };
  }
  const m = raw as Record<string, unknown>;
  if (!m.preTidyPositions || typeof m.preTidyPositions !== "object" || Array.isArray(m.preTidyPositions)) {
    return { preTidyPositions: null };
  }
  const cleaned: Record<string, { x: number; y: number }> = {};
  for (const [key, val] of Object.entries(m.preTidyPositions as Record<string, unknown>)) {
    if (!val || typeof val !== "object" || Array.isArray(val)) continue;
    const pos = val as Record<string, unknown>;
    const x = toFiniteNumber(pos.x);
    const y = toFiniteNumber(pos.y);
    if (x !== null && y !== null && key.trim()) {
      cleaned[key.trim()] = { x, y };
    }
  }
  return { preTidyPositions: Object.keys(cleaned).length > 0 ? cleaned : null };
}

/**
 * Defensive backwards-compatible sanitizer for loaded `canvas_data` JSONB.
 */
export function sanitizeCanvasData(raw: unknown): CanvasData {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { nodes: [], edges: [], meta: { preTidyPositions: null } };
  }

  const record = raw as { nodes?: unknown; edges?: unknown; meta?: unknown };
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
    const rawData =
      n.data && typeof n.data === "object" && !Array.isArray(n.data)
        ? (n.data as Record<string, unknown>)
        : {};

    const title =
      typeof rawData.title === "string" && rawData.title.trim()
        ? rawData.title.trim().slice(0, 140)
        : "Untitled Node";
    const status = (NODE_STATUSES as readonly string[]).includes(String(rawData.status))
      ? (rawData.status as NodeStatus)
      : "pending";
    const priority = (NODE_PRIORITIES as readonly string[]).includes(String(rawData.priority))
      ? (rawData.priority as NodePriority)
      : "core";
    const color = (CANVAS_NODE_COLORS as readonly string[]).includes(String(rawData.color))
      ? (rawData.color as CanvasNodeColor)
      : "cream";
    const dueDate =
      typeof rawData.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawData.dueDate)
        ? rawData.dueDate
        : null;
    const notesMd = typeof rawData.notesMd === "string" ? rawData.notesMd.slice(0, 20000) : "";
    const kind = (CANVAS_NODE_KINDS as readonly string[]).includes(String(rawData.kind))
      ? (rawData.kind as CanvasNodeKind)
      : undefined;
    const rawRot = toFiniteNumber(rawData.rotationDeg);
    const rotationDeg = rawRot !== null ? Math.min(45, Math.max(-45, rawRot)) : 0;
    const rawScale = toFiniteNumber(rawData.stickerScale);
    const stickerScale = rawScale !== null ? Math.min(3, Math.max(0.4, rawScale)) : 1;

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
      position: { x: parsedX ?? (index % 3) * 320, y: parsedY ?? Math.floor(index / 3) * 180 },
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
        kind,
        rotationDeg,
        isPinnedStraight: Boolean(rawData.isPinnedStraight),
        stickerKey: sanitizeArtKey(rawData.stickerKey),
        stampKey: sanitizeArtKey(rawData.stampKey),
        stickerScale,
        sketch: sanitizeSketchData(rawData.sketch),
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

    const id = typeof e.id === "string" && e.id.trim() ? e.id.trim() : `e-${source}-${target}-${index}`;
    if (edgeIds.has(id)) return;
    edgeIds.add(id);

    const inferred = inferHandlesFromPositions(sourceNode, targetNode);
    const edgeData =
      e.data && typeof e.data === "object" && !Array.isArray(e.data)
        ? (e.data as Record<string, unknown>)
        : {};
    const style: ConnectorStyle = edgeData.style === "dotted" ? "dotted" : "solid";
    const label = typeof edgeData.label === "string" ? edgeData.label.slice(0, 60) : undefined;

    edges.push({
      id,
      source,
      target,
      sourceHandle: normalizeHandleId(e.sourceHandle) ?? inferred.sourceHandle,
      targetHandle: normalizeHandleId(e.targetHandle) ?? inferred.targetHandle,
      type: "sketch",
      data: label ? { style, label } : { style },
    });
  });

  return { nodes, edges, meta: sanitizeMeta(record.meta) };
}
