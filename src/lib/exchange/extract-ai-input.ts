import {
  PATHTREE_EXCHANGE_FORMAT,
  pathtreeExchangeSchema,
  type PathtreeExchangeDoc,
} from "@/lib/exchange/pathtree-schema";
import { normalizeAndValidateUrl } from "@/lib/roadmap-utils";

export type AiExtractionResult =
  | {
      ok: true;
      source: "json" | "markdown";
      doc: PathtreeExchangeDoc;
      warnings: string[];
    }
  | {
      ok: false;
      error: string;
      warnings: string[];
    };

function findBalancedJsonObject(raw: string): string | null {
  const start = raw.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < raw.length; i += 1) {
    const ch = raw[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return raw.slice(start, i + 1);
      }
    }
  }
  return null;
}

function collectJsonCandidates(raw: string): string[] {
  const candidates: string[] = [];
  const trimmed = raw.trim();
  if (!trimmed) return candidates;

  // 1. Fenced code blocks (```json ... ``` or ``` ... ```)
  const fenceRegex = /```(?:json|pathtree)?\s*([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(trimmed)) !== null) {
    const body = match[1].trim();
    if (body.startsWith("{")) candidates.push(body);
  }

  // 2. Direct JSON object
  if (trimmed.startsWith("{")) {
    candidates.push(trimmed);
  }

  // 3. First balanced `{ ... }` extracted from chat prose
  const balanced = findBalancedJsonObject(trimmed);
  if (balanced && !candidates.includes(balanced)) {
    candidates.push(balanced);
  }

  return candidates;
}

function slugifyId(text: string, index: number): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return slug ? `${slug}-${index}` : `n-${index}`;
}

interface RawMarkdownNode {
  id: string;
  kind: "milestone" | "branch" | "sticky";
  title: string;
  parent?: string;
  near?: string;
  tasks: { title: string; isCompleted: boolean }[];
  links: { title: string; url: string }[];
  notes: string;
}

function parseMarkdownOutline(raw: string): {
  doc: PathtreeExchangeDoc | null;
  warnings: string[];
} {
  const warnings: string[] = [];
  const lines = raw.split(/\r?\n/);
  let docTitle: string | undefined;
  const rawNodes: RawMarkdownNode[] = [];
  let lastMilestoneId: string | undefined;
  let currentNode: RawMarkdownNode | null = null;
  let idx = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // # Roadmap Title
    const h1 = /^#\s+(.+)$/.exec(line);
    if (h1 && !docTitle) {
      docTitle = h1[1].trim().slice(0, 160);
      continue;
    }

    // ## Milestone
    const h2 = /^##\s+(.+)$/.exec(line);
    if (h2) {
      idx += 1;
      const id = slugifyId(h2[1], idx);
      const node: RawMarkdownNode = {
        id,
        kind: "milestone",
        title: h2[1].trim().slice(0, 140),
        tasks: [],
        links: [],
        notes: "",
      };
      rawNodes.push(node);
      lastMilestoneId = id;
      currentNode = node;
      continue;
    }

    // ### Branch (or deeper heading)
    const h3 = /^#{3,6}\s+(.+)$/.exec(line);
    if (h3) {
      idx += 1;
      const id = slugifyId(h3[1], idx);
      const node: RawMarkdownNode = {
        id,
        kind: "branch",
        title: h3[1].trim().slice(0, 140),
        parent: lastMilestoneId,
        tasks: [],
        links: [],
        notes: "",
      };
      rawNodes.push(node);
      currentNode = node;
      continue;
    }

    // > Sticky tip
    const quote = /^>\s+(.+)$/.exec(line);
    if (quote) {
      idx += 1;
      const text = quote[1].trim().replace(/^(tip|note):\s*/i, "").trim();
      rawNodes.push({
        id: `tip-${idx}`,
        kind: "sticky",
        title: text.slice(0, 140),
        near: currentNode?.id ?? lastMilestoneId,
        tasks: [],
        links: [],
        notes: text.length > 140 ? text : "",
      });
      continue;
    }

    // - [x] Checklist task or - [Title](url) link or plain bullet
    const taskMatch = /^[-*+]\s+\[([ xX])\]\s+(.+)$/.exec(line);
    if (taskMatch) {
      if (!currentNode) {
        idx += 1;
        currentNode = {
          id: slugifyId(taskMatch[2], idx),
          kind: "milestone",
          title: taskMatch[2].trim().slice(0, 140),
          tasks: [],
          links: [],
          notes: "",
        };
        rawNodes.push(currentNode);
        lastMilestoneId = currentNode.id;
      } else {
        currentNode.tasks.push({
          title: taskMatch[2].trim().slice(0, 200),
          isCompleted: taskMatch[1].toLowerCase() === "x",
        });
      }
      continue;
    }

    const linkMatch = /^(?:[-*+]\s+)?\[([^\]]+)\]\((.+)\)$/.exec(line);
    if (linkMatch) {
      const checked = normalizeAndValidateUrl(linkMatch[2]);
      if (!checked.ok) {
        warnings.push(`Skipped unsafe or invalid link "${linkMatch[1]}".`);
        continue;
      }
      if (currentNode) {
        currentNode.links.push({
          title: linkMatch[1].trim().slice(0, 120),
          url: checked.url,
        });
      }
      continue;
    }

    const bullet = /^[-*+]\s+(.+)$/.exec(line);
    if (bullet && currentNode) {
      currentNode.tasks.push({
        title: bullet[1].trim().slice(0, 200),
        isCompleted: false,
      });
    }
  }

  if (rawNodes.length === 0) {
    return { doc: null, warnings };
  }

  const parsed = pathtreeExchangeSchema.safeParse({
    format: PATHTREE_EXCHANGE_FORMAT,
    title: docTitle,
    nodes: rawNodes,
    edges: [],
  });

  if (!parsed.success) {
    return { doc: null, warnings: [parsed.error.issues[0]?.message ?? "Invalid Markdown outline."] };
  }
  return { doc: parsed.data, warnings };
}

/**
 * Tolerant AI input extractor:
 * 1. Tries fenced JSON blocks, raw JSON, or first balanced `{ ... }` in prose.
 * 2. Falls back to nested Markdown outlines (`#`, `##`, `###`, `- [ ]`, `[link](url)`, `>`).
 */
export function extractPathtreeInput(raw: string): AiExtractionResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Paste a pathtree/v1 JSON payload or a Markdown outline to import.",
      warnings: [],
    };
  }

  const candidates = collectJsonCandidates(trimmed);
  let lastValidationError: string | null = null;

  for (const candidate of candidates) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(candidate);
    } catch {
      continue;
    }

    const validated = pathtreeExchangeSchema.safeParse(parsedJson);
    if (validated.success) {
      return {
        ok: true,
        source: "json",
        doc: validated.data,
        warnings: [],
      };
    }

    const firstIssue = validated.error.issues[0];
    const path = firstIssue?.path.length ? `${firstIssue.path.join(".")}: ` : "";
    lastValidationError = `${path}${firstIssue?.message ?? "Invalid pathtree/v1 schema."}`;
  }

  if (lastValidationError) {
    return {
      ok: false,
      error: lastValidationError,
      warnings: [],
    };
  }

  // Fallback: nested Markdown outline
  const md = parseMarkdownOutline(trimmed);
  if (md.doc) {
    return {
      ok: true,
      source: "markdown",
      doc: md.doc,
      warnings: md.warnings,
    };
  }

  return {
    ok: false,
    error:
      "Could not find valid pathtree/v1 JSON or Markdown headings (## Milestone) in your input.",
    warnings: md.warnings,
  };
}
