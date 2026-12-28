"use client";

import { useState } from "react";
import { Check, Copy, Download, FileCode2, FileText, HardDriveDownload } from "lucide-react";
import {
  exportFullPathtreeJson,
  exportPathtreeMarkdown,
  exportSlimPathtreeJson,
} from "@/lib/exchange";
import type { CanvasData } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";

interface ExportTabProps {
  title: string;
  canvas: CanvasData;
}

function toSafeFilename(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return cleaned || "pathtree-roadmap";
}

function downloadTextFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 100);
}

export function ExportTab({ title, canvas }: ExportTabProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const slug = toSafeFilename(title);

  const slimJson = exportSlimPathtreeJson({ title }, canvas);
  const fullJson = exportFullPathtreeJson({ title }, canvas);
  const markdown = exportPathtreeMarkdown({ title }, canvas);

  async function copyContent(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      setCopiedId(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-xl border border-sketch-ink/25 bg-card p-3.5 sketch-shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileCode2 className="size-4 text-foreground" />
            <h3 className="font-hand text-base font-bold text-foreground">AI Review JSON (slim)</h3>
          </div>
          <span className="font-sans text-[11px] tabular-nums text-muted-foreground">
            {(slimJson.length / 1024).toFixed(1)} KB
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Strips coordinates, rotations, and sketch strokes for minimal AI token usage.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => void copyContent("slim", slimJson)}
            className="min-h-10 gap-1.5 sm:min-h-8"
          >
            {copiedId === "slim" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copiedId === "slim" ? "Copied ✓" : "Copy"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => downloadTextFile(slimJson, `${slug}.pathtree.json`, "application/json;charset=utf-8")}
            className="min-h-10 gap-1.5 sm:min-h-8"
          >
            <Download className="size-3.5" />
            Download
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-sketch-ink/25 bg-card p-3.5 sketch-shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDriveDownload className="size-4 text-foreground" />
            <h3 className="font-hand text-base font-bold text-foreground">Full Backup JSON (lossless)</h3>
          </div>
          <span className="font-sans text-[11px] tabular-nums text-muted-foreground">
            {(fullJson.length / 1024).toFixed(1)} KB
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Preserves exact positions, Untidy snapshots, stickers, stamps, and sketch drawings.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => downloadTextFile(fullJson, `${slug}-backup.pathtree.json`, "application/json;charset=utf-8")}
          className="min-h-10 gap-1.5 self-start sm:min-h-8"
        >
          <Download className="size-3.5" />
          Download Backup
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-sketch-ink/25 bg-card p-3.5 sketch-shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-foreground" />
            <h3 className="font-hand text-base font-bold text-foreground">Markdown Outline (.md)</h3>
          </div>
          <span className="font-sans text-[11px] tabular-nums text-muted-foreground">
            {(markdown.length / 1024).toFixed(1)} KB
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Clean readable checklist outline with headings, links, and sticky notes.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyContent("md", markdown)}
            className="min-h-10 gap-1.5 sm:min-h-8"
          >
            {copiedId === "md" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copiedId === "md" ? "Copied ✓" : "Copy"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => downloadTextFile(markdown, `${slug}.md`, "text/markdown;charset=utf-8")}
            className="min-h-10 gap-1.5 sm:min-h-8"
          >
            <Download className="size-3.5" />
            Download .md
          </Button>
        </div>
      </div>
    </div>
  );
}
