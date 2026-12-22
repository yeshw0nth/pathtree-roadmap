import { z } from "zod";
import type { FieldErrors } from "@/lib/action-result";
import {
  BRANCH_SIDES,
  CONNECTOR_STYLES,
  MEMBER_ROLES,
  NODE_KINDS,
  NODE_PRIORITIES,
  NODE_STATUSES,
  TEMPLATE_IDS,
  TIMEFRAME_TYPES,
  normalizeAndValidateUrl,
} from "@/lib/roadmap-utils";

export function zodFieldErrors(error: z.ZodError): FieldErrors {
  const fields: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!fields[key]) {
      fields[key] = [];
    }
    fields[key].push(issue.message);
  }
  return fields;
}

const optionalIsoDateSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (value === null || value === undefined) return null;
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  })
  .refine(
    (value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value),
    { error: "Date must use YYYY-MM-DD format." },
  );

const uuidSchema = z.string().trim().uuid({ error: "Invalid identifier." });

export const normalizedHttpUrlSchema = z
  .string()
  .trim()
  .min(1, { error: "URL is required." })
  .max(2048, { error: "URL is too long." })
  .transform((value, ctx) => {
    const result = normalizeAndValidateUrl(value);
    if (!result.ok) {
      ctx.addIssue({ code: "custom", message: result.error });
      return z.NEVER;
    }
    return result.url;
  });

// ============================================================================
// Auth Schemas
// ============================================================================
export const signInSchema = z.object({
  email: z.string().trim().email({ error: "Enter a valid email address." }),
  password: z
    .string()
    .min(6, { error: "Password must be at least 6 characters." }),
  next: z.string().optional(),
});

export const signUpSchema = z.object({
  email: z.string().trim().email({ error: "Enter a valid email address." }),
  password: z
    .string()
    .min(8, { error: "Password must be at least 8 characters." })
    .max(128, { error: "Password is too long." }),
});

// ============================================================================
// Dashboard Filter Params
// ============================================================================
export const dashboardFilterSchema = z.object({
  type: z
    .enum(["all", ...TIMEFRAME_TYPES])
    .catch("all"),
  q: z
    .string()
    .optional()
    .transform((value) => (value ?? "").trim().slice(0, 80)),
});

// ============================================================================
// Roadmap Schemas
// ============================================================================
export const createRoadmapSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "Title is required." })
    .max(120, { error: "Title must be 120 characters or fewer." }),
  description: z
    .string()
    .trim()
    .max(500, { error: "Description must be 500 characters or fewer." })
    .optional()
    .default(""),
  timeframeType: z.enum(TIMEFRAME_TYPES).default("target"),
  targetDate: optionalIsoDateSchema,
  templateId: z.enum(TEMPLATE_IDS).optional().default("blank"),
});

export const updateRoadmapMetaSchema = z.object({
  roadmapId: uuidSchema,
  title: z
    .string()
    .trim()
    .min(1, { error: "Title is required." })
    .max(120, { error: "Title must be 120 characters or fewer." }),
  description: z
    .string()
    .trim()
    .max(500, { error: "Description must be 500 characters or fewer." })
    .default(""),
  timeframeType: z.enum(TIMEFRAME_TYPES),
  targetDate: optionalIsoDateSchema,
  expectedVersion: z.number().int().min(1),
});

export const toggleRoadmapPublicSchema = z.object({
  roadmapId: uuidSchema,
  isPublic: z.boolean(),
});

export const softDeleteRoadmapSchema = z.object({
  roadmapId: uuidSchema,
});

export const createInviteLinkSchema = z.object({
  roadmapId: uuidSchema,
  role: z.enum(MEMBER_ROLES),
});

export const acceptInviteSchema = z.object({
  token: z
    .string()
    .trim()
    .min(8, { error: "Invalid invite token." })
    .max(200, { error: "Invalid invite token." }),
});

export const removeMemberSchema = z.object({
  roadmapId: uuidSchema,
  memberUserId: uuidSchema,
});

export const cloneRoadmapSchema = z.object({
  shareSlug: z
    .string()
    .trim()
    .min(4, { error: "Invalid share link." })
    .max(64, { error: "Invalid share link." }),
});

// ============================================================================
// Node, Task & Link Schemas
// ============================================================================
export const createNodeSchema = z.object({
  roadmapId: uuidSchema,
  parentId: z.union([uuidSchema, z.null(), z.undefined()]).transform((v) => v ?? null),
  nodeKind: z.enum(NODE_KINDS).default("milestone"),
  branchSide: z.enum(BRANCH_SIDES).default("center"),
  connectorStyle: z.enum(CONNECTOR_STYLES).default("solid"),
  title: z
    .string()
    .trim()
    .min(1, { error: "Node title is required." })
    .max(140, { error: "Node title must be 140 characters or fewer." }),
  priority: z.enum(NODE_PRIORITIES).default("core"),
  dueDate: optionalIsoDateSchema,
});

export const updateNodeSchema = z.object({
  nodeId: uuidSchema,
  roadmapId: uuidSchema,
  title: z
    .string()
    .trim()
    .min(1, { error: "Node title is required." })
    .max(140, { error: "Node title must be 140 characters or fewer." }),
  status: z.enum(NODE_STATUSES),
  priority: z.enum(NODE_PRIORITIES),
  dueDate: optionalIsoDateSchema,
  connectorStyle: z.enum(CONNECTOR_STYLES),
  branchSide: z.enum(BRANCH_SIDES),
  notesMd: z
    .string()
    .max(20000, { error: "Notes must be 20,000 characters or fewer." })
    .default(""),
  expectedVersion: z.number().int().min(1),
});

export const quickToggleNodeStatusSchema = z.object({
  nodeId: uuidSchema,
  roadmapId: uuidSchema,
  status: z.enum(NODE_STATUSES),
  expectedVersion: z.number().int().min(1),
});

export const reorderNodeSchema = z.object({
  nodeId: uuidSchema,
  roadmapId: uuidSchema,
  direction: z.enum(["up", "down"]),
});

export const deleteNodeSchema = z.object({
  nodeId: uuidSchema,
  roadmapId: uuidSchema,
});

export const addTaskSchema = z.object({
  nodeId: uuidSchema,
  roadmapId: uuidSchema,
  title: z
    .string()
    .trim()
    .min(1, { error: "Sub-task title is required." })
    .max(200, { error: "Sub-task title must be 200 characters or fewer." }),
});

export const toggleTaskSchema = z.object({
  taskId: uuidSchema,
  roadmapId: uuidSchema,
  isCompleted: z.boolean(),
});

export const deleteTaskSchema = z.object({
  taskId: uuidSchema,
  roadmapId: uuidSchema,
});

export const addLinkSchema = z.object({
  nodeId: uuidSchema,
  roadmapId: uuidSchema,
  title: z
    .string()
    .trim()
    .min(1, { error: "Link title is required." })
    .max(120, { error: "Link title must be 120 characters or fewer." }),
  url: normalizedHttpUrlSchema,
});

export const deleteLinkSchema = z.object({
  linkId: uuidSchema,
  roadmapId: uuidSchema,
});
