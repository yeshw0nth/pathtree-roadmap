"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, FileText, Sparkles, Wand2 } from "lucide-react";
import {
  buildConvertNotesPrompt,
  buildGenerateRoadmapPrompt,
  buildReviewRoadmapPrompt,
} from "@/lib/exchange";
import type { CanvasData } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface AiPromptsTabProps {
  roadmapTitle?: string;
  canvas?: CanvasData;
}

export function AiPromptsTab({ roadmapTitle, canvas }: AiPromptsTabProps) {
  const [goal, setGoal] = useState("");
  const [timeframe, setTimeframe] = useState<"daily" | "monthly" | "target" | "general">("target");
  const [notes, setNotes] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyPrompt(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      setCopiedId(null);
    }
  }

  const hasCanvas = Boolean(canvas && roadmapTitle);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-xl border border-sketch-ink/25 bg-card p-3.5 sketch-shadow-sm">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-foreground" />
          <h3 className="font-hand text-base font-bold text-foreground">Generate Roadmap Prompt</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Enter your goal and paste the copied prompt into ChatGPT, Claude, or Gemini.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. Become a backend engineer in 12 weeks"
            aria-label="Roadmap goal"
            className="min-h-10 flex-1 sm:min-h-9"
          />
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as typeof timeframe)}
            aria-label="Timeframe"
            className="min-h-10 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground sm:min-h-9"
          >
            <option value="target">Target</option>
            <option value="monthly">Monthly</option>
            <option value="daily">Daily</option>
            <option value="general">General</option>
          </select>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => void copyPrompt("gen", buildGenerateRoadmapPrompt(goal, timeframe))}
          className="min-h-10 gap-1.5 self-start sm:min-h-8"
        >
          {copiedId === "gen" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copiedId === "gen" ? "Copied ✓" : "Copy Generator Prompt"}
        </Button>
      </div>

      {hasCanvas && canvas && roadmapTitle && (
        <div className="flex flex-col gap-2 rounded-xl border border-sketch-ink/25 bg-card p-3.5 sketch-shadow-sm">
          <div className="flex items-center gap-2">
            <Wand2 className="size-4 text-foreground" />
            <h3 className="font-hand text-base font-bold text-foreground">Review &amp; Upgrade This Map</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Embeds your slim `pathtree/v1` JSON and instructs AI to keep node IDs stable so Smart Merge preserves your layout and progress.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyPrompt("review", buildReviewRoadmapPrompt({ title: roadmapTitle }, canvas))}
            className="min-h-10 gap-1.5 self-start sm:min-h-8"
          >
            {copiedId === "review" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copiedId === "review" ? "Copied ✓" : "Copy Review Prompt"}
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-xl border border-sketch-ink/25 bg-card p-3.5 sketch-shadow-sm">
        <div className="flex items-center gap-2">
          <FileText className="size-4 text-foreground" />
          <h3 className="font-hand text-base font-bold text-foreground">Convert Rough Notes / Syllabus</h3>
        </div>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Optional: paste messy notes or leave blank to copy a reusable template…"
          aria-label="Rough notes to convert"
          className="text-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void copyPrompt("notes", buildConvertNotesPrompt(notes))}
          className="min-h-10 gap-1.5 self-start sm:min-h-8"
        >
          {copiedId === "notes" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copiedId === "notes" ? "Copied ✓" : "Copy Convert Prompt"}
        </Button>
      </div>

      <a
        href="/schemas/pathtree-v1.schema.json"
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 self-end text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        <span>pathtree/v1 JSON Schema</span>
        <ExternalLink className="size-3" />
      </a>
    </div>
  );
}
