import {
  getColorForPriority,
  getSeededRotation,
  isRoadmapNode,
} from "@/lib/canvas-utils";
import type {
  PathtreeExchangeDoc,
  PathtreeExchangeNode,
} from "@/lib/exchange/pathtree-schema";
import type {
  CanvasData,
  CanvasEdge,
  CanvasHandleId,
  CanvasNode,
} from "@/lib/schemas/canvas";
import { getStickerCategories, STAMP_PRESET_KEYS } from "@/lib/sticker-catalog";

export interface CompilePathtreeResult {
  canvas: CanvasData;
  warnings: string[];
  title?: string;
  description?: string;
  timeframe?: PathtreeExchangeDoc["timeframe"];
  targetDate?: string | null;
}

const STAMP_ALIASES: Record<string, string> = {
  approved: "stamp-approved",
  done: "stamp-approved",
  pass: "stamp-approved",
  draft: "stamp-draft",
  wip: "stamp-draft",
  urgent: "stamp-urgent",
  important: "stamp-urgent",
  asap: "stamp-urgent",
  new: "stamp-new",
  fresh: "stamp-new",
  received: "stamp-received",
  paid: "stamp-paid",
  void: "stamp-void",
  cancelled: "stamp-void",
  member: "stamp-member",
};

const STICKER_ALIASES: Record<string, string> = {
  rocket: "rocket",
  launch: "rocket",
  star: "rating-five",
  trophy: "first-place",
  win: "first-place",
  award: "number-one",
  celebrate: "party-popper",
  party: "party-popper",
  coffee: "coffee-to-go",
  idea: "desk-lamp",
  laptop: "laptop-open",
  code: "laptop-open",
  check: "done",
  thumbsup: "thumbs-up",
  fire: "fireworks",
  hundred: "hundred",
  "100": "hundred",
};

function getVerifiedStickerSet(): Set<string> {
  const keys = new Set<string>(STAMP_PRESET_KEYS);
  for (const cat of getStickerCategories()) {
    for (const k of cat.keys) {
      keys.add(k);
    }
  }
  return keys;
}

function resolveArtKey(
  raw: string | undefined,
  mode: "stamp" | "sticker",
  verifiedKeys: Set<string>,
  warnings: string[],
  nodeTitle: string,
): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  const normalized = trimmed.toLowerCase().replace(/[\s_]+/g, "-");

  if (verifiedKeys.has(trimmed)) return trimmed;
  if (verifiedKeys.has(normalized)) return normalized;

  const aliasMap = mode === "stamp" ? STAMP_ALIASES : STICKER_ALIASES;
  const aliased = aliasMap[normalized] ?? aliasMap[normalized.replace(/^stamp-/, "")];
  if (aliased && verifiedKeys.has(aliased)) return aliased;

  if (mode === "stamp" && verifiedKeys.has(`stamp-${normalized}`)) {
    return `stamp-${normalized}`;
  }

  warnings.push(
    `Ignored unknown ${mode} key "${trimmed}" on "${nodeTitle}".`,
  );
  return undefined;
}

function ensureUniqueId(base: string | undefined, fallbackPrefix: string, index: number, used: Set<string>): string {
  const cleaned = (base ?? `${fallbackPrefix}-${index + 1}`).replace(/[^a-zA-Z0-9_-]/g, "-");
  let candidate = cleaned || `${fallbackPrefix}-${index + 1}`;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${cleaned}-${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}

function inferEdgeHandles(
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
 * Compiles a validated `pathtree/v1` exchange document into PathTree's
 * internal `CanvasData` with clean non-overlapping `roadmap.sh`-style auto-layout.
 */
export function compilePathtreeToCanvas(doc: PathtreeExchangeDoc): CompilePathtreeResult {
  const warnings: string[] = [];
  const verifiedKeys = getVerifiedStickerSet();
  const usedIds = new Set<string>();

  // Assign deterministic unique IDs while preserving explicit IDs for parent/edge references
  const resolvedIds = doc.nodes.map((n, i) => ensureUniqueId(n.id, "n", i, usedIds));
  const rawNodes: { id: string; input: PathtreeExchangeNode; index: number }[] = doc.nodes.map(
    (input, index) => ({ id: resolvedIds[index], input, index }),
  );
  const idSet = new Set(resolvedIds);

  // Partition nodes into spine milestones, branches, and freeform artifacts
  const milestones = rawNodes.filter((r) => r.input.kind === "milestone");
  const branches = rawNodes.filter((r) => r.input.kind === "branch");
  const artifacts = rawNodes.filter(
    (r) =>
      r.input.kind === "stickyNote" ||
      r.input.kind === "sticker" ||
      r.input.kind === "sketchCard",
  );

  // Group branches under their parent milestone (fallback to alternating unanchored row)
  const leftByParent = new Map<string, typeof branches>();
  const rightByParent = new Map<string, typeof branches>();
  const orphanBranches: typeof branches = [];
  const sideCounter = new Map<string, number>();

  for (const br of branches) {
    const parentId = br.input.parent;
    if (!parentId || !idSet.has(parentId)) {
      orphanBranches.push(br);
      continue;
    }

    let side = br.input.side;
    if (!side || side === "center") {
      const count = sideCounter.get(parentId) ?? 0;
      side = count % 2 === 0 ? "right" : "left";
      sideCounter.set(parentId, count + 1);
    }

    const bucket = side === "left" ? leftByParent : rightByParent;
    const list = bucket.get(parentId) ?? [];
    list.push(br);
    bucket.set(parentId, list);
  }

  // Compute non-overlapping roadmap.sh spine & branch coordinates
  const computedPositions = new Map<string, { x: number; y: number }>();
  const ROW_BASE_GAP = 180;
  const BRANCH_OFFSET_X = 340;
  const BRANCH_STEP_Y = 128;

  let cursorY = 0;
  for (const ms of milestones) {
    computedPositions.set(ms.id, ms.input.position ?? { x: 0, y: cursorY });

    const leftList = leftByParent.get(ms.id) ?? [];
    const rightList = rightByParent.get(ms.id) ?? [];
    const baseMsY = computedPositions.get(ms.id)!.y;

    leftList.forEach((b, i) => {
      computedPositions.set(
        b.id,
        b.input.position ?? { x: -BRANCH_OFFSET_X, y: baseMsY + i * BRANCH_STEP_Y },
      );
    });
    rightList.forEach((b, i) => {
      computedPositions.set(
        b.id,
        b.input.position ?? { x: BRANCH_OFFSET_X, y: baseMsY + i * BRANCH_STEP_Y },
      );
    });

    const maxStack = Math.max(leftList.length, rightList.length);
    cursorY = Math.max(cursorY + ROW_BASE_GAP + Math.max(0, maxStack - 1) * 110, baseMsY + ROW_BASE_GAP);
  }

  // Place unanchored branches cleanly below the spine
  orphanBranches.forEach((b, i) => {
    const col = i % 2 === 0 ? -BRANCH_OFFSET_X : BRANCH_OFFSET_X;
    computedPositions.set(
      b.id,
      b.input.position ?? { x: col, y: cursorY + Math.floor(i / 2) * BRANCH_STEP_Y },
    );
  });

  // Place stickies/stickers/sketchCards squarely beside their `near`/`parent` node
  // (picking the less crowded horizontal side relative to branches)
  const nearOffsets = new Map<string, number>();
  for (const art of artifacts) {
    if (art.input.position) {
      computedPositions.set(art.id, art.input.position);
      continue;
    }
    const anchorId = art.input.near ?? art.input.parent;
    const anchorPos = anchorId ? computedPositions.get(anchorId) : undefined;
    if (anchorId && anchorPos) {
      const n = nearOffsets.get(anchorId) ?? 0;
      nearOffsets.set(anchorId, n + 1);
      const isSticker = art.input.kind === "sticker";
      const leftCount = (leftByParent.get(anchorId) ?? []).length;
      const rightCount = (rightByParent.get(anchorId) ?? []).length;
      const placeLeft = leftCount < rightCount;
      const stackY = (placeLeft ? leftCount : rightCount) * 124;
      const sideX = placeLeft ? -BRANCH_OFFSET_X : BRANCH_OFFSET_X;
      computedPositions.set(art.id, {
        x: anchorPos.x + (isSticker ? (placeLeft ? -135 : 275) : sideX) + (n % 2) * 24,
        y: anchorPos.y + (isSticker ? -24 : stackY) + Math.floor(n / 2) * 155,
      });
    } else {
      computedPositions.set(art.id, {
        x: 340,
        y: cursorY + (nearOffsets.get("__root__") ?? 0) * 165,
      });
      nearOffsets.set("__root__", (nearOffsets.get("__root__") ?? 0) + 1);
    }
  }

  // Materialize CanvasNode[]
  const canvasNodes: CanvasNode[] = rawNodes.map(({ id, input }) => {
    const isMs = input.kind === "milestone";
    const resolvedStamp = resolveArtKey(input.stamp, "stamp", verifiedKeys, warnings, input.title);
    const resolvedSticker =
      input.kind === "sticker"
        ? resolveArtKey(input.sticker ?? input.stamp, "sticker", verifiedKeys, warnings, input.title)
        : undefined;

    if (input.kind === "sticker" && !resolvedSticker) {
      warnings.push(`Sticker "${input.title}" defaulted to "hundred" because no valid sticker key matched.`);
    }

    const defaultColor =
      input.kind === "stickyNote"
        ? "butter"
        : getColorForPriority(input.priority, isMs);

    const rotationDeg =
      input.rotationDeg !== undefined
        ? input.rotationDeg
        : input.kind === "stickyNote"
          ? getSeededRotation(id, 3)
          : input.kind === "sticker"
            ? getSeededRotation(id, 5)
            : 0;

    return {
      id,
      type: "sketch",
      position: computedPositions.get(id) ?? { x: 0, y: 0 },
      data: {
        title: input.title,
        status: input.status,
        priority: input.priority,
        color: input.color ?? defaultColor,
        dueDate: input.dueDate,
        notesMd: input.notes,
        tasks: input.tasks.map((t, idx) => ({
          id: t.id ?? `${id}-t${idx + 1}`,
          title: t.title,
          isCompleted: t.isCompleted,
        })),
        links: input.links.map((l, idx) => ({
          id: l.id ?? `${id}-l${idx + 1}`,
          title: l.title?.trim() || l.url.replace(/^https?:\/\//i, "").slice(0, 60),
          url: l.url,
        })),
        isMilestone: isMs,
        kind: input.kind,
        rotationDeg,
        isPinnedStraight: input.isPinnedStraight ?? false,
        stickerKey: input.kind === "sticker" ? resolvedSticker ?? "hundred" : undefined,
        stampKey: isRoadmapNode({ data: { kind: input.kind, isMilestone: isMs } as CanvasNode["data"] })
          ? resolvedStamp
          : undefined,
        stickerScale: input.scale ?? 1,
        sketch:
          input.kind === "sketchCard"
            ? input.sketch ?? { viewWidth: 260, viewHeight: 160, strokes: [] }
            : undefined,
      },
    };
  });

  const nodeMap = new Map(canvasNodes.map((n) => [n.id, n]));
  const edges: CanvasEdge[] = [];
  const edgePairKeys = new Set<string>();
  const usedEdgeIds = new Set<string>();

  const addEdgeIfValid = (
    sourceId: string,
    targetId: string,
    opts: {
      id?: string;
      style?: "solid" | "dotted";
      label?: string;
      sourceHandle?: CanvasHandleId | null;
      targetHandle?: CanvasHandleId | null;
    } = {},
  ) => {
    if (sourceId === targetId) return;
    const src = nodeMap.get(sourceId);
    const tgt = nodeMap.get(targetId);
    if (!src || !tgt) {
      warnings.push(`Skipped edge from "${sourceId}" to "${targetId}" (missing node).`);
      return;
    }
    const pairKey = `${sourceId}->${targetId}`;
    if (edgePairKeys.has(pairKey)) return;
    edgePairKeys.add(pairKey);

    const inferred = inferEdgeHandles(src, tgt);
    const id = ensureUniqueId(opts.id, `e-${sourceId}-${targetId}`, edges.length, usedEdgeIds);
    edges.push({
      id,
      source: sourceId,
      target: targetId,
      sourceHandle: opts.sourceHandle ?? inferred.sourceHandle,
      targetHandle: opts.targetHandle ?? inferred.targetHandle,
      type: "sketch",
      data: opts.label
        ? { style: opts.style ?? "solid", label: opts.label }
        : { style: opts.style ?? "solid" },
    });
  };

  // 1. Explicit edges[] — route non-adjacent spine cross-edges down an outer side channel
  const milestoneIdx = new Map(milestones.map((m, idx) => [m.id, idx]));
  for (const edge of doc.edges) {
    let sh = edge.sourceHandle;
    let th = edge.targetHandle;
    const sIdx = milestoneIdx.get(edge.from);
    const tIdx = milestoneIdx.get(edge.to);
    if (!sh && !th && sIdx !== undefined && tIdx !== undefined && Math.abs(tIdx - sIdx) > 1) {
      const lo = Math.min(sIdx, tIdx);
      const hi = Math.max(sIdx, tIdx);
      let leftBusy = 0;
      let rightBusy = 0;
      for (let i = lo; i <= hi; i += 1) {
        const mId = milestones[i].id;
        leftBusy += (leftByParent.get(mId) ?? []).length;
        rightBusy += (rightByParent.get(mId) ?? []).length;
      }
      const side: CanvasHandleId = leftBusy <= rightBusy ? "left" : "right";
      sh = side;
      th = side;
    }
    addEdgeIfValid(edge.from, edge.to, {
      id: edge.id,
      style: edge.style,
      label: edge.label,
      sourceHandle: sh,
      targetHandle: th,
    });
  }

  // 2. Auto-connect consecutive spine milestones if no explicit edge connects them
  for (let i = 0; i < milestones.length - 1; i += 1) {
    const cur = milestones[i].id;
    const nxt = milestones[i + 1].id;
    if (!edgePairKeys.has(`${cur}->${nxt}`) && !edgePairKeys.has(`${nxt}->${cur}`)) {
      addEdgeIfValid(cur, nxt, { sourceHandle: "bottom", targetHandle: "top", style: "solid" });
    }
  }

  // 3. Connect `parent` shorthand for roadmap branches
  for (const raw of rawNodes) {
    if (raw.input.kind === "stickyNote" || raw.input.kind === "sticker" || raw.input.kind === "sketchCard") {
      continue;
    }
    if (raw.input.parent && idSet.has(raw.input.parent)) {
      addEdgeIfValid(raw.input.parent, raw.id, {
        style: raw.input.priority === "alternative" ? "dotted" : "solid",
      });
    }
  }

  return {
    canvas: {
      nodes: canvasNodes,
      edges,
      meta: doc.meta ?? { preTidyPositions: null },
    },
    warnings,
    title: doc.title,
    description: doc.description,
    timeframe: doc.timeframe,
    targetDate: doc.targetDate ?? null,
  };
}
