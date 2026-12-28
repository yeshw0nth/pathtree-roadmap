export const TIMEFRAME_TYPES = [
  "daily",
  "monthly",
  "target",
  "general",
] as const;
export type TimeframeType = (typeof TIMEFRAME_TYPES)[number];

export const NODE_KINDS = ["milestone", "branch", "group"] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const BRANCH_SIDES = ["center", "left", "right"] as const;
export type BranchSide = (typeof BRANCH_SIDES)[number];

export const CONNECTOR_STYLES = ["solid", "dotted"] as const;
export type ConnectorStyle = (typeof CONNECTOR_STYLES)[number];

export const NODE_STATUSES = [
  "pending",
  "in_progress",
  "done",
  "skipped",
] as const;
export type NodeStatus = (typeof NODE_STATUSES)[number];

export const NODE_PRIORITIES = ["core", "alternative", "anytime"] as const;
export type NodePriority = (typeof NODE_PRIORITIES)[number];

export const MEMBER_ROLES = ["editor", "viewer"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const TEMPLATE_IDS = [
  "blank",
  "daily-deep-work",
  "monthly-sprint",
  "backend-mini",
] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const TIMEFRAME_LABELS: Record<TimeframeType, string> = {
  daily: "Daily",
  monthly: "Monthly",
  target: "Target",
  general: "General",
};

export const STATUS_LABELS: Record<NodeStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  done: "Done",
  skipped: "Skipped",
};

export const PRIORITY_LABELS: Record<NodePriority, string> = {
  core: "Core",
  alternative: "Alternative",
  anytime: "Anytime",
};

export interface RoadmapProgress {
  total: number;
  counted: number;
  done: number;
  inProgress: number;
  pending: number;
  skipped: number;
  percent: number;
}

export interface ChecklistProgress {
  done: number;
  total: number;
  percent: number;
}

export interface LayoutNodeInput {
  id: string;
  parent_id: string | null;
  branch_side: string;
  sort_order: number;
  created_at?: string;
}

export interface StructuredMilestoneRow<T extends LayoutNodeInput> {
  milestone: T;
  leftBranches: T[];
  rightBranches: T[];
}

export interface StructuredRoadmapLayout<T extends LayoutNodeInput> {
  rows: StructuredMilestoneRow<T>[];
  orphans: T[];
}

const SLUG_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const SCHEME_PREFIX_REGEX = /^([a-zA-Z][a-zA-Z0-9+.-]*):/;

export type UrlNormalizationResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

/**
 * Postel's Law URL normalizer & XSS/scheme guard.
 * Auto-prepends `https://` when no scheme is supplied, and strictly blocks
 * non-http/https schemes (`javascript:`, `data:`, `vbscript:`, `file:`, etc.)
 * as well as ambiguous protocol-relative URLs (`//example.com`).
 */
export function normalizeAndValidateUrl(raw: string): UrlNormalizationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "URL is required." };
  }

  if (trimmed.startsWith("//")) {
    return {
      ok: false,
      error: "Please enter a full URL starting with https:// or a domain name.",
    };
  }

  const schemeMatch = SCHEME_PREFIX_REGEX.exec(trimmed);
  let candidate = trimmed;

  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme !== "http" && scheme !== "https") {
      return {
        ok: false,
        error: "Only http:// and https:// links are allowed.",
      };
    }
  } else {
    candidate = `https://${trimmed}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: "Please enter a valid web URL." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "Only http:// and https:// links are allowed." };
  }

  const hostname = parsed.hostname;
  const isLocalhost = hostname === "localhost";
  const hasValidDomain = hostname.includes(".") && !hostname.startsWith(".") && !hostname.endsWith(".");
  if (!hostname || (!isLocalhost && !hasValidDomain) || /\s/.test(trimmed)) {
    return { ok: false, error: "Please enter a valid web URL (e.g. developer.mozilla.org)." };
  }

  return { ok: true, url: parsed.toString() };
}

/**
 * Computes completion rollup metrics for a roadmap's nodes.
 * `skipped` nodes are excluded from the completion denominator (`counted`).
 */
export function calculateRoadmapProgress(
  nodes: ReadonlyArray<{ status: string }>,
): RoadmapProgress {
  let done = 0;
  let inProgress = 0;
  let pending = 0;
  let skipped = 0;

  for (const node of nodes) {
    switch (node.status) {
      case "done":
        done += 1;
        break;
      case "in_progress":
        inProgress += 1;
        break;
      case "skipped":
        skipped += 1;
        break;
      default:
        pending += 1;
        break;
    }
  }

  const total = nodes.length;
  const counted = Math.max(0, total - skipped);
  const percent = counted === 0 ? 0 : Math.round((done / counted) * 100);

  return {
    total,
    counted,
    done,
    inProgress,
    pending,
    skipped,
    percent,
  };
}

/**
 * Computes checklist completion counts for a node card (`2/4`) and drawer.
 */
export function calculateChecklistProgress(
  tasks: ReadonlyArray<{ is_completed: boolean }>,
): ChecklistProgress {
  const total = tasks.length;
  if (total === 0) {
    return { done: 0, total: 0, percent: 0 };
  }
  const done = tasks.filter((task) => task.is_completed).length;
  return { done, total, percent: Math.round((done / total) * 100) };
}

function compareNodes(a: LayoutNodeInput, b: LayoutNodeInput): number {
  if (a.sort_order !== b.sort_order) {
    return a.sort_order - b.sort_order;
  }
  const createdA = a.created_at ?? "";
  const createdB = b.created_at ?? "";
  if (createdA !== createdB) {
    return createdA.localeCompare(createdB);
  }
  return a.id.localeCompare(b.id);
}

/**
 * Deterministically groups flat roadmap nodes into center-spine milestone rows
 * flanked by sorted left and right branches. Any node referencing a missing or
 * non-root parent is returned in `orphans` so data is never silently dropped.
 */
export function buildStructuredRoadmapLayout<T extends LayoutNodeInput>(
  nodes: ReadonlyArray<T>,
): StructuredRoadmapLayout<T> {
  const milestones: T[] = [];
  const childNodes: T[] = [];

  for (const node of nodes) {
    if (node.parent_id === null) {
      milestones.push(node);
    } else {
      childNodes.push(node);
    }
  }

  milestones.sort(compareNodes);
  const milestoneIds = new Set(milestones.map((m) => m.id));

  const leftByParent = new Map<string, T[]>();
  const rightByParent = new Map<string, T[]>();
  const orphans: T[] = [];

  for (const child of childNodes) {
    const parentId = child.parent_id;
    if (!parentId || !milestoneIds.has(parentId)) {
      orphans.push(child);
      continue;
    }

    const bucket = child.branch_side === "left" ? leftByParent : rightByParent;
    const existing = bucket.get(parentId);
    if (existing) {
      existing.push(child);
    } else {
      bucket.set(parentId, [child]);
    }
  }

  const rows: StructuredMilestoneRow<T>[] = milestones.map((milestone) => {
    const leftBranches = (leftByParent.get(milestone.id) ?? []).slice().sort(compareNodes);
    const rightBranches = (rightByParent.get(milestone.id) ?? []).slice().sort(compareNodes);
    return {
      milestone,
      leftBranches,
      rightBranches,
    };
  });

  orphans.sort(compareNodes);

  return { rows, orphans };
}

/**
 * Generates a URL-safe random slug (default 10 chars) using Web Crypto.
 */
export function generateShortSlug(length = 10): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += SLUG_ALPHABET[bytes[i] % SLUG_ALPHABET.length];
  }
  return result;
}

/**
 * Generates a high-entropy URL-safe token for `/join/[token]` invite links.
 */
export function generateInviteToken(byteLength = 24): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

const ISO_DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseUtcMidnight(isoDate: string): number | null {
  if (!ISO_DATE_ONLY_REGEX.test(isoDate)) return null;
  const [yearStr, monthStr, dayStr] = isoDate.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

export interface TargetDateCountdown {
  label: string;
  daysRemaining: number;
  isOverdue: boolean;
  isToday: boolean;
}

/**
 * Pure, hydration-safe countdown label for YYYY-MM-DD dates.
 * Accepts an explicit `todayIso` string (UTC date) for deterministic tests & SSR.
 */
export function formatTargetDateCountdown(
  targetDate: string | null | undefined,
  todayIso?: string,
): TargetDateCountdown | null {
  if (!targetDate) return null;
  const targetMs = parseUtcMidnight(targetDate);
  if (targetMs === null) return null;

  const resolvedToday = todayIso ?? new Date().toISOString().slice(0, 10);
  const todayMs = parseUtcMidnight(resolvedToday);
  if (todayMs === null) return null;

  const diffDays = Math.round((targetMs - todayMs) / 86_400_000);

  if (diffDays === 0) {
    return {
      label: "Due today",
      daysRemaining: 0,
      isOverdue: false,
      isToday: true,
    };
  }

  if (diffDays > 0) {
    return {
      label: diffDays === 1 ? "1 day left" : `${diffDays} days left`,
      daysRemaining: diffDays,
      isOverdue: false,
      isToday: false,
    };
  }

  const overdueDays = Math.abs(diffDays);
  return {
    label: overdueDays === 1 ? "1 day overdue" : `${overdueDays} days overdue`,
    daysRemaining: diffDays,
    isOverdue: true,
    isToday: false,
  };
}

function normalizeOriginCandidate(raw: string | null | undefined, defaultScheme = "https://"): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `${defaultScheme}${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function isLocalhostOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "[::1]";
  } catch {
    return false;
  }
}

/**
 * Resolves the canonical app origin without trailing slash.
 * In production (`NODE_ENV === "production"`), NEVER returns `http://localhost:3000`:
 * `NEXT_PUBLIC_APP_URL` (if non-localhost) -> `VERCEL_PROJECT_PRODUCTION_URL` -> `VERCEL_URL` -> `""`.
 */
export function getSafeAppUrl(
  envUrl?: string | null,
  env: Record<string, string | undefined> = process.env,
): string {
  const isProd = env.NODE_ENV === "production";
  const explicit = normalizeOriginCandidate(envUrl ?? env.NEXT_PUBLIC_APP_URL);
  const vercelProd = normalizeOriginCandidate(env.VERCEL_PROJECT_PRODUCTION_URL);
  const vercelUrl = normalizeOriginCandidate(env.VERCEL_URL);

  if (isProd) {
    if (explicit && !isLocalhostOrigin(explicit)) return explicit;
    if (vercelProd && !isLocalhostOrigin(vercelProd)) return vercelProd;
    if (vercelUrl && !isLocalhostOrigin(vercelUrl)) return vercelUrl;
    return "";
  }

  return explicit ?? vercelProd ?? vercelUrl ?? "http://localhost:3000";
}

/**
 * Maps Supabase/Postgres error objects into safe, calm user-facing messages
 * without leaking raw SQL, table schemas, or stack traces.
 */
export function getDatabaseErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (!error || typeof error !== "object") return fallback;
  const record = error as { code?: string; message?: string };
  const code = record.code ?? "";
  const message = (record.message ?? "").toLowerCase();

  if (code === "42501") {
    return "You do not have permission to perform this action.";
  }
  if (code === "23505") {
    return "That record already exists. Please try again.";
  }
  if (code === "P0002") {
    if (message.includes("invite")) {
      return "This invite link is invalid or the roadmap was removed.";
    }
    if (message.includes("public roadmap")) {
      return "This roadmap is private or no longer exists.";
    }
    return "The requested item could not be found.";
  }
  if (code === "22023") {
    if (message.includes("expired")) {
      return "This invite link has expired.";
    }
    if (message.includes("maximum uses")) {
      return "This invite link has reached its maximum number of uses.";
    }
    return "One or more submitted values are invalid.";
  }
  if (code === "23514") {
    return "Please check your inputs and try again.";
  }

  return fallback;
}
