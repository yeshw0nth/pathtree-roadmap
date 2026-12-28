import { exportSlimPathtreeJson, type ExportMetaOptions } from "@/lib/exchange/export-pathtree";
import type { CanvasData } from "@/lib/schemas/canvas";

const FORMAT_RULES = `Return ONLY a single valid JSON object matching format "pathtree/v1" (no coordinates needed — PathTree auto-lays out the spine and branches):
- "format": "pathtree/v1"
- "title": concise roadmap title
- "timeframe": "daily" | "monthly" | "target" | "general"
- "nodes": array (max 250) where each node has:
  - "id": short unique kebab-case id
  - "kind": "milestone" (main spine) | "branch" (left/right child) | "sticky" (helpful tip/note, excluded from progress)
  - "title" (for milestone/branch) or "text" (for sticky)
  - "parent": id of parent node (for branch)
  - "side": "left" | "right" (for branch)
  - "near": id of anchor node (for sticky)
  - "priority": "core" | "alternative" | "anytime"
  - "color": "cream" | "butter" | "mint" | "sky" | "lavender" | "rose"
  - "stamp": optional ("new" | "draft" | "urgent" | "approved")
  - "tasks": array of actionable checklist strings (or { "text": "...", "done": false })
  - "links": array of { "title": "...", "url": "https://..." } (only real, safe https URLs)
- "edges": optional extra connections [{ "from": "id1", "to": "id2", "style": "solid"|"dotted", "label": "optional" }]`;

export function buildGenerateRoadmapPrompt(
  goal: string,
  timeframe: "daily" | "monthly" | "target" | "general" = "target",
): string {
  const cleanGoal = goal.trim() || "Learn TypeScript and build a full-stack web app";
  return `You are an expert curriculum & execution planner. Build a clear, practical PathTree roadmap for this goal:

GOAL: ${cleanGoal}
TIMEFRAME: ${timeframe}

${FORMAT_RULES}

Include 5–8 logical milestones along the spine, 1–2 left/right branches where helpful (alternatives or bonus practice), actionable checklists, and 2–3 concise sticky tips for common pitfalls.`;
}

export function buildReviewRoadmapPrompt(
  meta: ExportMetaOptions,
  canvas: CanvasData,
): string {
  const slimJson = exportSlimPathtreeJson(meta, canvas);
  return `You are an expert mentor reviewing an existing PathTree roadmap. Keep existing node IDs intact so PathTree can Smart-Merge your upgrades without losing the user's layout or checked-off progress.

Instructions:
1. Keep every existing milestone/branch "id" that still makes sense.
2. Add missing critical steps, better checklists, safe https:// resource links, or helpful "sticky" tips.
3. Do NOT mark existing completed tasks as incomplete.
4. ${FORMAT_RULES}

Current roadmap (slim pathtree/v1):
\`\`\`json
${slimJson}
\`\`\``;
}

export function buildConvertNotesPrompt(rawNotes: string): string {
  const sample = rawNotes.trim() || "[Paste your rough notes, syllabus, or meeting bullets here]";
  return `Convert the following rough notes into a clean, structured PathTree roadmap.

${FORMAT_RULES}

Rough notes / syllabus:
"""
${sample}
"""`;
}
