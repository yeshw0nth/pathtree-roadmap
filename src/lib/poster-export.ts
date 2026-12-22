import { calculateCanvasProgress, getNodeKind } from "@/lib/canvas-utils";
import type { CanvasData, CanvasNode, CanvasNodeColor } from "@/lib/schemas/canvas";

export type PosterTheme = "light" | "dark";

interface ThemePalette {
  bg: string;
  dot: string;
  ink: string;
  muted: string;
  cardBg: string;
  border: string;
  doneBg: string;
  doneFg: string;
  wipBg: string;
  wipFg: string;
  tape: string;
  stampStroke: string;
  colors: Record<CanvasNodeColor, { bg: string; border: string; fg: string }>;
}

const POSTER_PALETTES: Record<PosterTheme, ThemePalette> = {
  light: {
    bg: "#FCFBF4",
    dot: "#DDD6C5",
    ink: "#2A2420",
    muted: "#5A524A",
    cardBg: "#FFFFFF",
    border: "#3D352E",
    doneBg: "#DCFCE7",
    doneFg: "#166534",
    wipBg: "#FEF3C7",
    wipFg: "#92400E",
    tape: "rgba(241, 224, 172, 0.78)",
    stampStroke: "#B91C1C",
    colors: {
      cream: { bg: "#FFFDF7", border: "#4A4038", fg: "#2A2420" },
      butter: { bg: "#FEF3C7", border: "#92400E", fg: "#451A03" },
      mint: { bg: "#DCFCE7", border: "#166534", fg: "#052E16" },
      sky: { bg: "#E0F2FE", border: "#075985", fg: "#082F49" },
      lavender: { bg: "#EDE9FE", border: "#5B21B6", fg: "#2E1065" },
      rose: { bg: "#FFE4E6", border: "#9F1239", fg: "#4C0519" },
    },
  },
  dark: {
    bg: "#1D1C22",
    dot: "#383543",
    ink: "#F1EDE4",
    muted: "#B8B2C0",
    cardBg: "#26242E",
    border: "#B8B2C0",
    doneBg: "#143526",
    doneFg: "#86EFAC",
    wipBg: "#3B2D14",
    wipFg: "#FCD34D",
    tape: "rgba(184, 178, 192, 0.32)",
    stampStroke: "#FCA5A5",
    colors: {
      cream: { bg: "#2B2933", border: "#C4BEB0", fg: "#F1EDE4" },
      butter: { bg: "#3A3120", border: "#D9B664", fg: "#FEF3C7" },
      mint: { bg: "#1E342A", border: "#6EC497", fg: "#DCFCE7" },
      sky: { bg: "#1D2F3F", border: "#7AB8E8", fg: "#E0F2FE" },
      lavender: { bg: "#2B243D", border: "#B096E6", fg: "#EDE9FE" },
      rose: { bg: "#3B222A", border: "#E38B9A", fg: "#FFE4E6" },
    },
  },
};

export interface PosterResult {
  svg: string;
  width: number;
  height: number;
}

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getNodeBox(node: CanvasNode): { w: number; h: number } {
  const kind = getNodeKind(node);
  if (kind === "stickyNote") return { w: 208, h: 144 };
  if (kind === "sketchCard") return { w: 280, h: 192 };
  if (kind === "sticker") {
    const px = Math.round(92 * (node.data.stickerScale ?? 1));
    return { w: px, h: px };
  }
  return { w: 244, h: 86 };
}

function wrapLines(text: string, maxChars = 28, maxLines = 3): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      if (lines.length === maxLines) {
        lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, maxChars - 1)}…`;
        return lines;
      }
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current.length > maxChars ? `${current.slice(0, maxChars - 1)}…` : current);
  return lines;
}

function resolvePosterPenColor(raw: string, palette: ThemePalette): string {
  if (raw === "var(--ll-red)") return palette.stampStroke;
  if (raw === "var(--ll-green)") return palette.doneFg;
  if (raw === "var(--ll-ink-you)") return palette.colors.sky.border;
  return palette.ink;
}

function computeBounds(nodes: CanvasNode[]) {
  if (nodes.length === 0) {
    return { minX: 0, minY: 0, maxX: 640, maxY: 220 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    const { w, h } = getNodeBox(node);
    minX = Math.min(minX, node.position.x);
    minY = Math.min(minY, node.position.y);
    maxX = Math.max(maxX, node.position.x + w);
    maxY = Math.max(maxY, node.position.y + h);
  }
  return { minX, minY, maxX, maxY };
}

export function buildRoadmapPosterSvg(
  title: string,
  canvas: CanvasData,
  theme: PosterTheme = "light",
): PosterResult {
  const palette = POSTER_PALETTES[theme];
  const progress = calculateCanvasProgress(canvas.nodes);
  const padding = 64;
  const headerH = 92;
  const footerH = 38;
  const bounds = computeBounds(canvas.nodes);
  const contentW = Math.max(560, bounds.maxX - bounds.minX);
  const contentH = Math.max(200, bounds.maxY - bounds.minY);
  const width = Math.round(contentW + padding * 2);
  const height = Math.round(contentH + padding * 2 + headerH + footerH);
  const offsetX = padding - bounds.minX;
  const offsetY = headerH + padding - bounds.minY;

  const nodeMap = new Map(canvas.nodes.map((n) => [n.id, n]));
  const fontStack = "ui-rounded, 'Segoe UI', system-ui, sans-serif";

  const edgeSvg = canvas.edges
    .map((edge) => {
      const src = nodeMap.get(edge.source);
      const tgt = nodeMap.get(edge.target);
      if (!src || !tgt || src.id === tgt.id) return "";
      const sb = getNodeBox(src);
      const tb = getNodeBox(tgt);
      const x1 = src.position.x + sb.w / 2 + offsetX;
      const y1 = src.position.y + sb.h / 2 + offsetY;
      const x2 = tgt.position.x + tb.w / 2 + offsetX;
      const y2 = tgt.position.y + tb.h / 2 + offsetY;
      const dash = edge.data?.style === "dotted" ? ' stroke-dasharray="6 6"' : "";
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const label = edge.data?.label?.trim();
      const labelSvg = label
        ? `<rect x="${mx - 44}" y="${my - 11}" width="88" height="22" rx="11" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1" /><text x="${mx}" y="${my + 4}" text-anchor="middle" font-family="${fontStack}" font-size="11" fill="${palette.ink}">${escapeXml(label.slice(0, 18))}</text>`
        : "";
      return `<path d="M ${x1} ${y1} Q ${mx} ${y1} ${mx} ${my} T ${x2} ${y2}" fill="none" stroke="${palette.border}" stroke-width="2"${dash} stroke-linecap="round" />${labelSvg}`;
    })
    .join("\n");

  const nodeSvg = canvas.nodes
    .map((node) => {
      const kind = getNodeKind(node);
      const { w, h } = getNodeBox(node);
      const x = node.position.x + offsetX;
      const y = node.position.y + offsetY;
      const c = palette.colors[node.data.color] ?? palette.colors.cream;
      const rot = node.data.isPinnedStraight ? 0 : node.data.rotationDeg ?? 0;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const transform = rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : "";

      if (kind === "sticker") {
        const label = escapeXml((node.data.stickerKey ?? "sticker").replace(/^stamp-/, "").toUpperCase());
        return `<g${transform}><rect x="${x}" y="${y + h / 3}" width="${w}" height="${h / 3}" rx="8" fill="none" stroke="${palette.stampStroke}" stroke-width="2.5" stroke-dasharray="4 2" /><text x="${cx}" y="${cy + 5}" text-anchor="middle" font-family="${fontStack}" font-size="12" font-weight="700" fill="${palette.stampStroke}">${label}</text></g>`;
      }

      if (kind === "sketchCard") {
        const sketch = node.data.sketch;
        const strokes = (sketch?.strokes ?? [])
          .map((s) => {
            const d = s.points
              .map(([px, py], i) => `${i === 0 ? "M" : "L"} ${x + 12 + (px / (sketch?.viewWidth || 260)) * (w - 24)} ${y + 34 + (py / (sketch?.viewHeight || 160)) * (h - 46)}`)
              .join(" ");
            return `<path d="${d}" fill="none" stroke="${resolvePosterPenColor(s.color, palette)}" stroke-width="${s.width}" stroke-linecap="round" stroke-linejoin="round" />`;
          })
          .join("");
        return `<g${transform}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.6" /><rect x="${cx - 24}" y="${y - 6}" width="48" height="12" rx="2" fill="${palette.tape}" /><text x="${x + 12}" y="${y + 22}" font-family="${fontStack}" font-size="12" font-weight="700" fill="${palette.ink}">${escapeXml(node.data.title.slice(0, 32))}</text><rect x="${x + 12}" y="${y + 32}" width="${w - 24}" height="${h - 44}" rx="8" fill="${palette.bg}" stroke="${palette.dot}" stroke-dasharray="4 4" />${strokes}</g>`;
      }

      if (kind === "stickyNote") {
        const lines = wrapLines(node.data.title, 24, 4);
        const textLines = lines
          .map((line, idx) => `<text x="${x + 14}" y="${y + 38 + idx * 18}" font-family="${fontStack}" font-size="13" font-weight="600" fill="${c.fg}">${escapeXml(line)}</text>`)
          .join("");
        return `<g${transform}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${c.bg}" stroke="${c.border}" stroke-width="1.2" /><rect x="${cx - 26}" y="${y - 6}" width="52" height="12" rx="2" fill="${palette.tape}" />${textLines}</g>`;
      }

      const lines = wrapLines(node.data.title, 26, 2);
      const textLines = lines
        .map((line, idx) => `<text x="${x + 16}" y="${y + 36 + idx * 19}" font-family="${fontStack}" font-size="${node.data.isMilestone ? 15 : 14}" font-weight="${node.data.isMilestone ? 700 : 600}" fill="${c.fg}">${escapeXml(line)}</text>`)
        .join("");
      const badgeText = node.data.stampKey
        ? node.data.stampKey.replace(/^stamp-/, "").toUpperCase()
        : node.data.status === "done"
          ? "DONE"
          : node.data.status === "in_progress"
            ? "WIP"
            : "";
      const badgeSvg = badgeText
        ? `<rect x="${x + w - 66}" y="${y - 10}" width="58" height="20" rx="5" fill="${node.data.status === "done" ? palette.doneBg : palette.wipBg}" stroke="${node.data.stampKey ? palette.stampStroke : c.border}" stroke-width="1.2" /><text x="${x + w - 37}" y="${y + 4}" text-anchor="middle" font-family="${fontStack}" font-size="10" font-weight="700" fill="${node.data.stampKey ? palette.stampStroke : node.data.status === "done" ? palette.doneFg : palette.wipFg}">${escapeXml(badgeText.slice(0, 8))}</text>`
        : "";
      return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${c.bg}" stroke="${c.border}" stroke-width="${node.data.isMilestone ? 2.4 : 1.6}" />${badgeSvg}${textLines}</g>`;
    })
    .join("\n");

  const emptySvg =
    canvas.nodes.length === 0
      ? `<rect x="${width / 2 - 160}" y="${headerH + 72}" width="320" height="96" rx="14" fill="${palette.cardBg}" stroke="${palette.border}" stroke-dasharray="6 4" /><text x="${width / 2}" y="${headerH + 125}" text-anchor="middle" font-family="${fontStack}" font-size="15" font-weight="600" fill="${palette.muted}">Empty roadmap canvas</text>`
      : "";

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <pattern id="pt-dots" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.4" fill="${palette.dot}" />
    </pattern>
  </defs>
  <rect width="${width}" height="${height}" fill="${palette.bg}" />
  <rect width="${width}" height="${height}" fill="url(#pt-dots)" />
  <text x="${padding}" y="48" font-family="${fontStack}" font-size="28" font-weight="700" fill="${palette.ink}">${escapeXml(title)}</text>
  <text x="${padding}" y="74" font-family="${fontStack}" font-size="14" fill="${palette.muted}">${progress.done}/${progress.counted} milestones done (${progress.percent}%) · PathTree</text>
  <line x1="${padding}" y1="${headerH}" x2="${width - padding}" y2="${headerH}" stroke="${palette.dot}" stroke-width="1.5" />
  ${edgeSvg}
  ${nodeSvg}
  ${emptySvg}
  <text x="${width - padding}" y="${height - 16}" text-anchor="end" font-family="${fontStack}" font-size="11" fill="${palette.muted}">Exported from PathTree Looseleaf Studio</text>
</svg>`;

  return { svg, width, height };
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
}

export function downloadPosterSvg(title: string, canvas: CanvasData, theme: PosterTheme) {
  const { svg } = buildRoadmapPosterSvg(title, canvas, theme);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "roadmap";
  triggerDownload(url, `${slug}-poster.svg`);
  URL.revokeObjectURL(url);
}

export async function downloadPosterPng(
  title: string,
  canvas: CanvasData,
  theme: PosterTheme,
  scale = 2,
): Promise<boolean> {
  const { svg, width, height } = buildRoadmapPosterSvg(title, canvas, theme);
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "roadmap";

  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(false), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const el = document.createElement("canvas");
        el.width = Math.max(1, Math.round(width * scale));
        el.height = Math.max(1, Math.round(height * scale));
        const ctx = el.getContext("2d");
        if (!ctx) return resolve(false);
        ctx.drawImage(img, 0, 0, el.width, el.height);
        triggerDownload(el.toDataURL("image/png"), `${slug}-poster.png`);
        resolve(true);
      } catch {
        resolve(false);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    img.src = dataUrl;
  });
}
