import { z } from "zod";
import {
  CONNECTOR_STYLES,
  NODE_PRIORITIES,
  NODE_STATUSES,
  normalizeAndValidateUrl,
} from "@/lib/roadmap-utils";

export const CANVAS_NODE_COLORS = [
  "cream",
  "butter",
  "mint",
  "sky",
  "lavender",
  "rose",
] as const;
export type CanvasNodeColor = (typeof CANVAS_NODE_COLORS)[number];

export const CANVAS_NODE_KINDS = [
  "milestone",
  "branch",
  "stickyNote",
  "sketchCard",
  "sticker",
] as const;
export type CanvasNodeKind = (typeof CANVAS_NODE_KINDS)[number];

export const CANVAS_HANDLE_IDS = ["top", "right", "bottom", "left"] as const;
export type CanvasHandleId = (typeof CANVAS_HANDLE_IDS)[number];

export const MAX_SKETCH_STROKES = 60;
export const MAX_SKETCH_POINTS_PER_STROKE = 200;
export const MAX_SKETCH_SERIALIZED_BYTES = 32_768;

const canvasIsoDateSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (value === null || value === undefined) return null;
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  })
  .refine((value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value), {
    error: "Due date must use YYYY-MM-DD format.",
  });

const canvasLinkUrlSchema = z
  .string()
  .trim()
  .min(1, { error: "URL is required." })
  .max(2048, { error: "URL is too long." })
  .transform((value, ctx) => {
    const res = normalizeAndValidateUrl(value);
    if (!res.ok) {
      ctx.addIssue({ code: "custom", message: res.error });
      return z.NEVER;
    }
    return res.url;
  });

export const canvasTaskSchema = z.object({
  id: z.string().trim().min(1).max(100),
  title: z
    .string()
    .trim()
    .min(1, { error: "Sub-task title is required." })
    .max(200, { error: "Sub-task title must be 200 characters or fewer." }),
  isCompleted: z.boolean().default(false),
});
export type CanvasTask = z.infer<typeof canvasTaskSchema>;

export const canvasLinkSchema = z.object({
  id: z.string().trim().min(1).max(100),
  title: z
    .string()
    .trim()
    .min(1, { error: "Link title is required." })
    .max(120, { error: "Link title must be 120 characters or fewer." }),
  url: canvasLinkUrlSchema,
});
export type CanvasLink = z.infer<typeof canvasLinkSchema>;

export const canvasSketchPointSchema = z.tuple([
  z.number().finite().min(-1000).max(2000),
  z.number().finite().min(-1000).max(2000),
]);

export const canvasSketchStrokeSchema = z.object({
  color: z.string().trim().min(1).max(32).default("var(--ll-ink)"),
  width: z.number().finite().min(0.5).max(24).default(2.5),
  points: z
    .array(canvasSketchPointSchema)
    .min(1)
    .max(MAX_SKETCH_POINTS_PER_STROKE),
});
export type CanvasSketchStroke = z.infer<typeof canvasSketchStrokeSchema>;

export const canvasSketchDataSchema = z
  .object({
    viewWidth: z.number().finite().min(100).max(1000).default(260),
    viewHeight: z.number().finite().min(80).max(800).default(160),
    strokes: z.array(canvasSketchStrokeSchema).max(MAX_SKETCH_STROKES).default([]),
  })
  .superRefine((value, ctx) => {
    const serializedLen = JSON.stringify(value).length;
    if (serializedLen > MAX_SKETCH_SERIALIZED_BYTES) {
      ctx.addIssue({
        code: "custom",
        message: "Sketch card data exceeds the maximum allowed size.",
      });
    }
  });
export type CanvasSketchData = z.infer<typeof canvasSketchDataSchema>;

const safeArtKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9-]+$/i, { error: "Invalid art key." });

export const canvasNodeDataSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "Node title is required." })
    .max(140, { error: "Node title must be 140 characters or fewer." }),
  status: z.enum(NODE_STATUSES).default("pending"),
  priority: z.enum(NODE_PRIORITIES).default("core"),
  color: z.enum(CANVAS_NODE_COLORS).default("cream"),
  dueDate: canvasIsoDateSchema.default(null),
  notesMd: z
    .string()
    .max(20000, { error: "Notes must be 20,000 characters or fewer." })
    .default(""),
  tasks: z.array(canvasTaskSchema).max(100).default([]),
  links: z.array(canvasLinkSchema).max(50).default([]),
  isMilestone: z.boolean().optional(),
  // v3 Looseleaf Paper Studio backwards-compatible extensions
  kind: z.enum(CANVAS_NODE_KINDS).optional(),
  rotationDeg: z.number().finite().min(-45).max(45).default(0),
  isPinnedStraight: z.boolean().default(false),
  stickerKey: safeArtKeySchema.optional(),
  stampKey: safeArtKeySchema.optional(),
  stickerScale: z.number().finite().min(0.4).max(3).default(1),
  sketch: canvasSketchDataSchema.optional(),
});
export type CanvasNodeData = z.infer<typeof canvasNodeDataSchema>;

export const canvasNodeSchema = z.object({
  id: z.string().trim().min(1).max(100),
  type: z.literal("sketch").default("sketch"),
  position: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
  }),
  data: canvasNodeDataSchema,
});
export type CanvasNode = z.infer<typeof canvasNodeSchema>;

export const canvasEdgeSchema = z.object({
  id: z.string().trim().min(1).max(160),
  source: z.string().trim().min(1).max(100),
  target: z.string().trim().min(1).max(100),
  sourceHandle: z.enum(CANVAS_HANDLE_IDS).nullable().optional(),
  targetHandle: z.enum(CANVAS_HANDLE_IDS).nullable().optional(),
  type: z.literal("sketch").default("sketch"),
  data: z
    .object({
      style: z.enum(CONNECTOR_STYLES).default("solid"),
      label: z.string().max(60).optional(),
    })
    .default({ style: "solid" }),
});
export type CanvasEdge = z.infer<typeof canvasEdgeSchema>;

export const canvasViewportSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  zoom: z.number().finite().min(0.1).max(4),
});

export const canvasPositionMapSchema = z.record(
  z.string().trim().min(1).max(100),
  z.object({
    x: z.number().finite(),
    y: z.number().finite(),
  }),
);

export const canvasMetaSchema = z.object({
  preTidyPositions: canvasPositionMapSchema.nullable().default(null),
});
export type CanvasMeta = z.infer<typeof canvasMetaSchema>;

export const canvasDataSchema = z.object({
  nodes: z.array(canvasNodeSchema).max(300).default([]),
  edges: z.array(canvasEdgeSchema).max(600).default([]),
  viewport: canvasViewportSchema.optional(),
  meta: canvasMetaSchema.default({ preTidyPositions: null }),
});
export type CanvasData = z.infer<typeof canvasDataSchema>;

export const saveRoadmapCanvasSchema = z.object({
  roadmapId: z.string().trim().uuid({ error: "Invalid roadmap identifier." }),
  canvasData: canvasDataSchema,
  expectedUpdatedAt: z
    .string()
    .trim()
    .min(1)
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});

export const MAX_IMPORT_SERIALIZED_BYTES = 1_500_000;

export const createRoadmapFromImportSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "Roadmap title is required." })
    .max(120, { error: "Title must be 120 characters or fewer." }),
  description: z
    .string()
    .trim()
    .max(500, { error: "Description must be 500 characters or fewer." })
    .optional()
    .default(""),
  timeframeType: z
    .enum(["daily", "monthly", "target", "general"])
    .optional()
    .default("target"),
  targetDate: canvasIsoDateSchema.optional().default(null),
  canvasData: canvasDataSchema.superRefine((val, ctx) => {
    if (JSON.stringify(val).length > MAX_IMPORT_SERIALIZED_BYTES) {
      ctx.addIssue({
        code: "custom",
        message: "This roadmap backup is too large to import (max 1.5 MB).",
      });
    }
  }),
});

export const EMPTY_CANVAS_DATA: CanvasData = {
  nodes: [],
  edges: [],
  meta: { preTidyPositions: null },
};

/**
 * Safely parses unknown JSONB from Postgres into a clean typed CanvasData object.
 */
export function parseCanvasData(raw: unknown): CanvasData {
  const parsed = canvasDataSchema.safeParse(raw);
  if (parsed.success) {
    return parsed.data;
  }
  return EMPTY_CANVAS_DATA;
}
