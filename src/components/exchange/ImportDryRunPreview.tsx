"use client";

import { AlertTriangle } from "lucide-react";
import type { SmartMergeDiff } from "@/lib/exchange";
import { Badge } from "@/components/ui/badge";

export interface ImportPreviewCounts {
  milestones: number;
  branches: number;
  stickies: number;
  edges: number;
  tasks: number;
  links: number;
}

interface ImportDryRunPreviewProps {
  title: string;
  source: "json" | "markdown";
  counts: ImportPreviewCounts;
  mergeDiff?: SmartMergeDiff | null;
  warnings: string[];
}

export function ImportDryRunPreview({
  title,
  source,
  counts,
  mergeDiff,
  warnings,
}: ImportDryRunPreviewProps) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-sketch-ink/25 bg-card p-3 sketch-shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="truncate font-hand text-base font-bold text-foreground">
          {title}
        </span>
        <Badge variant="secondary">
          {source === "json" ? "pathtree/v1 JSON" : "Markdown Outline"}
        </Badge>
      </div>
      <p className="text-xs tabular-nums text-muted-foreground">
        {counts.milestones} milestones · {counts.branches} branches · {counts.stickies} stickies ·{" "}
        {counts.edges} edges · {counts.tasks} tasks · {counts.links} links
      </p>
      {mergeDiff && (
        <p className="text-xs text-status-done-fg">
          Smart Merge preview: +{mergeDiff.added} nodes, {mergeDiff.updated} updated, +
          {mergeDiff.stickiesAdded} stickies, +{mergeDiff.edgesAdded} edges (keeps your layout &amp;
          checked progress)
        </p>
      )}
      {warnings.length > 0 && (
        <div className="flex flex-col gap-1 rounded-lg border border-status-progress-border bg-status-progress px-2.5 py-1.5 text-[11px] text-status-progress-fg">
          {warnings.slice(0, 4).map((w, idx) => (
            <span key={idx} className="inline-flex items-start gap-1">
              <AlertTriangle className="mt-0.5 size-3 shrink-0" />
              <span>{w}</span>
            </span>
          ))}
          {warnings.length > 4 && <span>+{warnings.length - 4} more warnings</span>}
        </div>
      )}
    </div>
  );
}
