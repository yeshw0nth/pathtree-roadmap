import { getNodeKind, isRoadmapNode } from "@/lib/canvas-utils";
import { PATHTREE_EXCHANGE_FORMAT } from "@/lib/exchange/pathtree-schema";
import type { CanvasData, CanvasNode } from "@/lib/schemas/canvas";
import type { TimeframeType } from "@/lib/roadmap-utils";

export interface ExportMetaOptions {
  title: string;
  description?: string;
  timeframe?: TimeframeType;
  targetDate?: string | null;
}

function toShortKind(node: CanvasNode): "milestone" | "branch" | "sticky" | "sticker" | "sketch" {
  const kind = getNodeKind(node);
  if (kind === "stickyNote") return "sticky";
  if (kind === "sketchCard") return "sketch";
  return kind;
}

/**
 * Exports a roadmap into **Slim AI JSON** — stripping layout coordinates,
 * rotations, `preTidyPositions`, and sketch stroke blobs to minimize tokens.
 */
export function exportSlimPathtreeJson(
  meta: ExportMetaOptions,
  canvas: CanvasData,
): string {
  const nodes = canvas.nodes
    .filter((n) => getNodeKind(n) !== "sketchCard" && getNodeKind(n) !== "sticker")
    .map((node) => {
      const kind = toShortKind(node);
      const base: Record<string, unknown> = {
        id: node.id,
        kind,
        title: node.data.title,
      };
      if (kind === "sticky") {
        base.text = node.data.notesMd
          ? `${node.data.title}\n${node.data.notesMd}`
          : node.data.title;
        delete base.title;
        if (node.data.color !== "butter") base.color = node.data.color;
        return base;
      }
      if (node.data.status !== "pending") base.status = node.data.status;
      if (node.data.priority !== "core") base.priority = node.data.priority;
      if (node.data.color !== "cream") base.color = node.data.color;
      if (node.data.dueDate) base.dueDate = node.data.dueDate;
      if (node.data.stampKey) base.stamp = node.data.stampKey;
      if (node.data.notesMd.trim()) base.notes = node.data.notesMd.trim();
      if (node.data.tasks.length > 0) {
        base.tasks = node.data.tasks.map((t) =>
          t.isCompleted ? { text: t.title, done: true } : t.title,
        );
      }
      if (node.data.links.length > 0) {
        base.links = node.data.links.map((l) => ({ title: l.title, url: l.url }));
      }
      return base;
    });

  const keptIds = new Set(nodes.map((n) => String(n.id)));
  const edges = canvas.edges
    .filter((e) => keptIds.has(e.source) && keptIds.has(e.target))
    .map((edge) => {
      const out: Record<string, unknown> = { from: edge.source, to: edge.target };
      if (edge.data?.style === "dotted") out.style = "dotted";
      if (edge.data?.label) out.label = edge.data.label;
      return out;
    });

  const payload: Record<string, unknown> = {
    format: PATHTREE_EXCHANGE_FORMAT,
    title: meta.title,
    ...(meta.description ? { description: meta.description } : {}),
    ...(meta.timeframe ? { timeframe: meta.timeframe } : {}),
    ...(meta.targetDate ? { targetDate: meta.targetDate } : {}),
    nodes,
    ...(edges.length > 0 ? { edges } : {}),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Exports a roadmap into **Full Backup JSON** — lossless representation
 * preserving exact positions, `preTidyPositions`, stickers, stamps, and sketches.
 */
export function exportFullPathtreeJson(
  meta: ExportMetaOptions,
  canvas: CanvasData,
): string {
  const nodes = canvas.nodes.map((node) => {
    const kind = toShortKind(node);
    return {
      id: node.id,
      kind,
      title: node.data.title,
      status: node.data.status,
      priority: node.data.priority,
      color: node.data.color,
      dueDate: node.data.dueDate,
      ...(node.data.notesMd ? { notes: node.data.notesMd } : {}),
      ...(node.data.tasks.length > 0
        ? {
            tasks: node.data.tasks.map((t) => ({
              id: t.id,
              text: t.title,
              done: t.isCompleted,
            })),
          }
        : {}),
      ...(node.data.links.length > 0
        ? {
            links: node.data.links.map((l) => ({
              id: l.id,
              title: l.title,
              url: l.url,
            })),
          }
        : {}),
      ...(node.data.stampKey ? { stamp: node.data.stampKey } : {}),
      ...(node.data.stickerKey ? { sticker: node.data.stickerKey } : {}),
      ...(node.data.stickerScale !== 1 ? { scale: node.data.stickerScale } : {}),
      ...(node.data.rotationDeg !== 0 ? { rotationDeg: node.data.rotationDeg } : {}),
      ...(node.data.isPinnedStraight ? { isPinnedStraight: true } : {}),
      position: { x: node.position.x, y: node.position.y },
      ...(node.data.sketch ? { sketch: node.data.sketch } : {}),
    };
  });

  const edges = canvas.edges.map((edge) => ({
    id: edge.id,
    from: edge.source,
    to: edge.target,
    style: edge.data?.style ?? "solid",
    ...(edge.data?.label ? { label: edge.data.label } : {}),
    sourceHandle: edge.sourceHandle ?? null,
    targetHandle: edge.targetHandle ?? null,
  }));

  return JSON.stringify(
    {
      format: PATHTREE_EXCHANGE_FORMAT,
      title: meta.title,
      description: meta.description ?? "",
      timeframe: meta.timeframe ?? "target",
      targetDate: meta.targetDate ?? null,
      meta: canvas.meta ?? { preTidyPositions: null },
      nodes,
      edges,
    },
    null,
    2,
  );
}

/**
 * Exports a roadmap into readable **Markdown** checklists with headings, links, and sticky tips.
 */
export function exportPathtreeMarkdown(
  meta: ExportMetaOptions,
  canvas: CanvasData,
): string {
  const lines: string[] = [`# ${meta.title}`];
  if (meta.description?.trim()) {
    lines.push("", meta.description.trim());
  }

  const roadmapNodes = canvas.nodes.filter(isRoadmapNode);
  const stickies = canvas.nodes.filter((n) => getNodeKind(n) === "stickyNote");

  const milestones = roadmapNodes
    .filter((n) => getNodeKind(n) === "milestone")
    .sort((a, b) => a.position.y - b.position.y);
  const branches = roadmapNodes.filter((n) => getNodeKind(n) === "branch");
  const outgoing = new Map<string, string[]>();
  for (const edge of canvas.edges) {
    const list = outgoing.get(edge.source) ?? [];
    list.push(edge.target);
    outgoing.set(edge.source, list);
  }
  const branchMap = new Map(branches.map((b) => [b.id, b]));
  const emittedBranches = new Set<string>();

  const renderNodeDetails = (node: CanvasNode) => {
    if (node.data.dueDate) {
      lines.push(`_Due: ${node.data.dueDate}_`);
    }
    if (node.data.notesMd.trim()) {
      lines.push(node.data.notesMd.trim());
    }
    for (const task of node.data.tasks) {
      lines.push(`- [${task.isCompleted ? "x" : " "}] ${task.title}`);
    }
    for (const link of node.data.links) {
      lines.push(`- [${link.title}](${link.url})`);
    }
  };

  for (const ms of milestones) {
    lines.push("", `## ${ms.data.title}`);
    renderNodeDetails(ms);
    for (const targetId of outgoing.get(ms.id) ?? []) {
      const br = branchMap.get(targetId);
      if (!br || emittedBranches.has(br.id)) continue;
      emittedBranches.add(br.id);
      lines.push("", `### ${br.data.title}`);
      renderNodeDetails(br);
    }
  }

  for (const br of branches) {
    if (emittedBranches.has(br.id)) continue;
    lines.push("", `### ${br.data.title}`);
    renderNodeDetails(br);
  }

  if (stickies.length > 0) {
    lines.push("", "## Notes & Tips");
    for (const sticky of stickies) {
      const text = sticky.data.notesMd
        ? `${sticky.data.title} — ${sticky.data.notesMd}`
        : sticky.data.title;
      lines.push(`> ${text}`);
    }
  }

  return `${lines.join("\n")}\n`;
}
