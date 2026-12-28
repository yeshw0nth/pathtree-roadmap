import { z } from "zod";
import {
  CANVAS_HANDLE_IDS,
  CANVAS_NODE_COLORS,
  canvasPositionMapSchema,
  canvasSketchDataSchema,
  type CanvasNodeColor,
  type CanvasNodeKind,
} from "@/lib/schemas/canvas";
import {
  normalizeAndValidateUrl,
  type ConnectorStyle,
  type NodePriority,
  type NodeStatus,
  type TimeframeType,
} from "@/lib/roadmap-utils";

export const PATHTREE_EXCHANGE_FORMAT = "pathtree/v1" as const;
export const MAX_EXCHANGE_NODES = 250;
export const MAX_EXCHANGE_EDGES = 400;

export type ExchangeSide = "left" | "right" | "center";

const KIND_ALIASES: Record<string, CanvasNodeKind> = {
  milestone: "milestone",
  root: "milestone",
  stage: "milestone",
  phase: "milestone",
  spine: "milestone",
  branch: "branch",
  topic: "branch",
  step: "branch",
  subtopic: "branch",
  task: "branch",
  sticky: "stickyNote",
  stickynote: "stickyNote",
  sticky_note: "stickyNote",
  note: "stickyNote",
  tip: "stickyNote",
  sticker: "sticker",
  badge: "sticker",
  sketch: "sketchCard",
  sketchcard: "sketchCard",
  sketch_card: "sketchCard",
  drawing: "sketchCard",
};

const STATUS_ALIASES: Record<string, NodeStatus> = {
  pending: "pending",
  todo: "pending",
  not_started: "pending",
  in_progress: "in_progress",
  inprogress: "in_progress",
  wip: "in_progress",
  doing: "in_progress",
  active: "in_progress",
  done: "done",
  complete: "done",
  completed: "done",
  finished: "done",
  skipped: "skipped",
  skip: "skipped",
  optional_skip: "skipped",
};

const PRIORITY_ALIASES: Record<string, NodePriority> = {
  core: "core",
  required: "core",
  must: "core",
  essential: "core",
  high: "core",
  alternative: "alternative",
  alt: "alternative",
  optional: "alternative",
  option: "alternative",
  medium: "alternative",
  anytime: "anytime",
  later: "anytime",
  bonus: "anytime",
  low: "anytime",
};

const COLOR_ALIASES: Record<string, CanvasNodeColor> = {
  cream: "cream",
  paper: "cream",
  white: "cream",
  butter: "butter",
  yellow: "butter",
  gold: "butter",
  amber: "butter",
  mint: "mint",
  green: "mint",
  sage: "mint",
  sky: "sky",
  blue: "sky",
  cyan: "sky",
  lavender: "lavender",
  purple: "lavender",
  violet: "lavender",
  rose: "rose",
  pink: "rose",
  red: "rose",
  coral: "rose",
};

const SIDE_ALIASES: Record<string, ExchangeSide> = {
  left: "left",
  l: "left",
  right: "right",
  r: "right",
  center: "center",
  c: "center",
  spine: "center",
};

const TIMEFRAME_ALIASES: Record<string, TimeframeType> = {
  daily: "daily",
  day: "daily",
  monthly: "monthly",
  month: "monthly",
  target: "target",
  goal: "target",
  deadline: "target",
  general: "general",
  evergreen: "general",
};

const EDGE_STYLE_ALIASES: Record<string, ConnectorStyle> = {
  solid: "solid",
  line: "solid",
  dotted: "dotted",
  dashed: "dotted",
  optional: "dotted",
};

const cleanKey = (raw: string) => raw.trim().toLowerCase().replace(/[\s-]+/g, "_");

const normalizedKindSchema = z.string().transform((raw, ctx) => {
  const mapped = KIND_ALIASES[cleanKey(raw)];
  if (!mapped) {
    ctx.addIssue({ code: "custom", message: `Unknown node kind "${raw}".` });
    return z.NEVER;
  }
  return mapped;
});

const normalizedStatusSchema = z.string().transform((raw) => STATUS_ALIASES[cleanKey(raw)] ?? "pending");
const normalizedPrioritySchema = z.string().transform((raw) => PRIORITY_ALIASES[cleanKey(raw)] ?? "core");
const normalizedColorSchema = z.string().transform((raw) => {
  const key = cleanKey(raw);
  if (COLOR_ALIASES[key]) return COLOR_ALIASES[key];
  return (CANVAS_NODE_COLORS as readonly string[]).includes(key)
    ? (key as CanvasNodeColor)
    : "cream";
});
const normalizedSideSchema = z.string().transform((raw) => SIDE_ALIASES[cleanKey(raw)] ?? "right");
const normalizedTimeframeSchema = z.string().transform((raw) => TIMEFRAME_ALIASES[cleanKey(raw)] ?? "target");
const normalizedEdgeStyleSchema = z.string().transform((raw) => EDGE_STYLE_ALIASES[cleanKey(raw)] ?? "solid");

const optionalDateSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (value === null || value === undefined) return null;
    const trimmed = value.trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
  });

const safeUrlSchema = z
  .string()
  .trim()
  .min(1, { error: "Link URL is required." })
  .max(2048, { error: "Link URL is too long." })
  .transform((value, ctx) => {
    const res = normalizeAndValidateUrl(value);
    if (!res.ok) {
      ctx.addIssue({ code: "custom", message: res.error });
      return z.NEVER;
    }
    return res.url;
  });

export const exchangeTaskSchema = z
  .union([
    z.string().trim().min(1).max(200),
    z.object({
      id: z.string().trim().min(1).max(100).optional(),
      text: z.string().trim().min(1).max(200).optional(),
      title: z.string().trim().min(1).max(200).optional(),
      done: z.boolean().optional(),
      isCompleted: z.boolean().optional(),
    }),
  ])
  .transform((value, ctx) => {
    if (typeof value === "string") {
      return { id: undefined as string | undefined, title: value, isCompleted: false };
    }
    const label = value.text ?? value.title;
    if (!label) {
      ctx.addIssue({ code: "custom", message: "Task item requires text or title." });
      return z.NEVER;
    }
    return {
      id: value.id,
      title: label,
      isCompleted: Boolean(value.done ?? value.isCompleted),
    };
  });

export const exchangeLinkSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  url: safeUrlSchema,
});

export const exchangeNodeSchema = z
  .object({
    id: z.string().trim().min(1).max(100).optional(),
    kind: normalizedKindSchema.optional(),
    title: z.string().trim().max(140).optional(),
    text: z.string().max(2000).optional(),
    parent: z.string().trim().min(1).max(100).nullable().optional(),
    near: z.string().trim().min(1).max(100).nullable().optional(),
    side: normalizedSideSchema.optional(),
    status: normalizedStatusSchema.optional(),
    priority: normalizedPrioritySchema.optional(),
    color: normalizedColorSchema.optional(),
    dueDate: optionalDateSchema.optional(),
    notes: z.string().max(20000).optional(),
    body: z.string().max(20000).optional(),
    content: z.string().max(20000).optional(),
    tasks: z.array(exchangeTaskSchema).max(100).optional(),
    checklist: z.array(exchangeTaskSchema).max(100).optional(),
    links: z.array(exchangeLinkSchema).max(50).default([]),
    stamp: z.string().trim().min(1).max(80).optional(),
    sticker: z.string().trim().min(1).max(80).optional(),
    scale: z.number().finite().min(0.4).max(3).optional(),
    rotationDeg: z.number().finite().min(-45).max(45).optional(),
    isPinnedStraight: z.boolean().optional(),
    position: z.object({ x: z.number().finite(), y: z.number().finite() }).optional(),
    sketch: canvasSketchDataSchema.optional(),
  })
  .transform((node) => {
    const kind: CanvasNodeKind = node.kind ?? (node.parent ? "branch" : "milestone");
    const rawTitle = node.title?.trim() || "";
    const rawBody = (node.text ?? node.body ?? node.content ?? "").trim();
    const mergedTasks = [...(node.tasks ?? []), ...(node.checklist ?? [])].slice(0, 100);
    let title = rawTitle;
    let notes = node.notes ?? "";

    if (!title && rawBody) {
      const lines = rawBody.split(/\r?\n/);
      title = (lines[0] ?? "").trim().slice(0, 140);
      const rest = lines.slice(1).join("\n").trim();
      if (rest) {
        notes = notes ? `${rest}\n${notes}` : rest;
      }
    } else if (title && rawBody && !notes.includes(rawBody)) {
      notes = notes ? `${notes}\n\n${rawBody}` : rawBody;
    }
    if (!title) {
      title =
        kind === "sticker"
          ? node.sticker ?? "Sticker"
          : kind === "stickyNote"
            ? "Quick note…"
            : kind === "sketchCard"
              ? "Quick Sketch"
              : "Untitled Step";
    }

    return {
      ...node,
      kind,
      title,
      notes,
      tasks: mergedTasks,
      status: node.status ?? ("pending" as NodeStatus),
      priority: node.priority ?? (kind === "milestone" || kind === "branch" ? ("core" as NodePriority) : ("anytime" as NodePriority)),
      dueDate: node.dueDate ?? null,
    };
  });

export const exchangeEdgeSchema = z
  .object({
    id: z.string().trim().min(1).max(160).optional(),
    from: z.string().trim().min(1).max(100).optional(),
    to: z.string().trim().min(1).max(100).optional(),
    source: z.string().trim().min(1).max(100).optional(),
    target: z.string().trim().min(1).max(100).optional(),
    style: normalizedEdgeStyleSchema.default("solid"),
    label: z.string().trim().max(60).optional(),
    sourceHandle: z.enum(CANVAS_HANDLE_IDS).nullable().optional(),
    targetHandle: z.enum(CANVAS_HANDLE_IDS).nullable().optional(),
  })
  .transform((edge, ctx) => {
    const from = edge.from ?? edge.source;
    const to = edge.to ?? edge.target;
    if (!from || !to) {
      ctx.addIssue({ code: "custom", message: "Edge requires both from/source and to/target node IDs." });
      return z.NEVER;
    }
    return {
      id: edge.id,
      from,
      to,
      style: edge.style,
      label: edge.label || undefined,
      sourceHandle: edge.sourceHandle ?? null,
      targetHandle: edge.targetHandle ?? null,
    };
  });

export const pathtreeExchangeSchema = z.object({
  format: z
    .enum([PATHTREE_EXCHANGE_FORMAT, "pathtree"])
    .optional()
    .default(PATHTREE_EXCHANGE_FORMAT)
    .transform(() => PATHTREE_EXCHANGE_FORMAT),
  version: z.union([z.string().max(20), z.number()]).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().max(2000).optional(),
  timeframe: normalizedTimeframeSchema.optional(),
  targetDate: optionalDateSchema.optional(),
  meta: z
    .object({
      preTidyPositions: canvasPositionMapSchema.nullable().default(null),
    })
    .optional(),
  nodes: z
    .array(exchangeNodeSchema)
    .max(MAX_EXCHANGE_NODES, {
      error: `Roadmap exceeds maximum limit of ${MAX_EXCHANGE_NODES} nodes.`,
    })
    .default([]),
  edges: z
    .array(exchangeEdgeSchema)
    .max(MAX_EXCHANGE_EDGES, {
      error: `Roadmap exceeds maximum limit of ${MAX_EXCHANGE_EDGES} edges.`,
    })
    .default([]),
});

export type PathtreeExchangeDoc = z.infer<typeof pathtreeExchangeSchema>;
export type PathtreeExchangeNode = z.infer<typeof exchangeNodeSchema>;
export type PathtreeExchangeEdge = z.infer<typeof exchangeEdgeSchema>;
