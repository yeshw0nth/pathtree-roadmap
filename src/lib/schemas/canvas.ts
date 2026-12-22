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

export const CANVAS_HANDLE_IDS = ["top", "right", "bottom", "left"] as const;
export type CanvasHandleId = (typeof CANVAS_HANDLE_IDS)[number];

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

export const canvasDataSchema = z.object({
  nodes: z.array(canvasNodeSchema).max(300).default([]),
  edges: z.array(canvasEdgeSchema).max(600).default([]),
  viewport: canvasViewportSchema.optional(),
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

export const EMPTY_CANVAS_DATA: CanvasData = { nodes: [], edges: [] };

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
