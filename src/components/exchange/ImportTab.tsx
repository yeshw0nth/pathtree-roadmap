"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2, Merge, Plus, Replace } from "lucide-react";
import { createRoadmapFromImportAction } from "@/lib/actions/roadmaps";
import { getNodeKind } from "@/lib/canvas-utils";
import {
  compilePathtreeToCanvas,
  extractPathtreeInput,
  smartMergePathtreeCanvas,
} from "@/lib/exchange";
import type { CanvasData } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ImportDryRunPreview } from "@/components/exchange/ImportDryRunPreview";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_EXT = /\.(json|md|txt)$/i;

interface ImportTabProps {
  currentCanvas?: CanvasData;
  canEdit: boolean;
  onApplyCanvas?: (next: CanvasData) => void;
  onFitView?: () => void;
  onClose: () => void;
}

export function ImportTab({
  currentCanvas,
  canEdit,
  onApplyCanvas,
  onFitView,
  onClose,
}: ImportTabProps) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [rawText, setRawText] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [isPending, startTransition] = useTransition();

  const preview = useMemo(() => {
    if (!rawText.trim()) return null;
    const extracted = extractPathtreeInput(rawText);
    if (!extracted.ok) return { ok: false as const, error: extracted.error };

    const compiled = compilePathtreeToCanvas(extracted.doc);
    const warnings = [...extracted.warnings, ...compiled.warnings];
    const counts = {
      milestones: compiled.canvas.nodes.filter((n) => getNodeKind(n) === "milestone").length,
      branches: compiled.canvas.nodes.filter((n) => getNodeKind(n) === "branch").length,
      stickies: compiled.canvas.nodes.filter((n) => getNodeKind(n) === "stickyNote").length,
      edges: compiled.canvas.edges.length,
      tasks: compiled.canvas.nodes.reduce((sum, n) => sum + n.data.tasks.length, 0),
      links: compiled.canvas.nodes.reduce((sum, n) => sum + n.data.links.length, 0),
    };
    const merged =
      currentCanvas && canEdit
        ? smartMergePathtreeCanvas(currentCanvas, compiled.canvas, warnings)
        : null;

    return { ok: true as const, source: extracted.source, compiled, warnings, counts, merged };
  }, [rawText, currentCanvas, canEdit]);

  async function readFile(file: File) {
    setFileError(null);
    setActionError(null);
    setConfirmReplace(false);
    if (!ALLOWED_EXT.test(file.name)) {
      setFileError("Please choose a .json, .pathtree.json, .md, or .txt file.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError("File is too large (max 2 MB). Try a slim AI export.");
      return;
    }
    try {
      const content = await file.text();
      if (content.includes("\u0000")) {
        setFileError("This file appears to be binary. Choose a text JSON or Markdown file.");
        return;
      }
      setRawText(content);
    } catch {
      setFileError("Could not read this file. Try pasting its text instead.");
    }
  }

  function handleCreateNew() {
    if (!preview || !preview.ok) return;
    setActionError(null);
    startTransition(async () => {
      const result = await createRoadmapFromImportAction({
        title: (preview.compiled.title || "Imported Roadmap").slice(0, 120),
        description: (preview.compiled.description || "").slice(0, 500),
        timeframeType: preview.compiled.timeframe ?? "target",
        targetDate: preview.compiled.targetDate ?? null,
        canvasData: preview.compiled.canvas,
      });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      onClose();
      router.push(`/roadmaps/${result.data.id}`);
    });
  }

  function applyCanvas(next: CanvasData) {
    onApplyCanvas?.(next);
    window.setTimeout(() => onFitView?.(), 80);
    onClose();
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files[0];
          if (dropped) void readFile(dropped);
        }}
        className={`flex flex-col items-center gap-2 rounded-xl border border-dashed p-4 text-center transition-colors ${
          dragging ? "border-ring bg-muted" : "border-sketch-ink/35 bg-card"
        }`}
      >
        <FileUp className="size-5 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">
          Drop a <span className="font-medium text-foreground">.json</span>,{" "}
          <span className="font-medium text-foreground">.pathtree.json</span>,{" "}
          <span className="font-medium text-foreground">.md</span>, or{" "}
          <span className="font-medium text-foreground">.txt</span> file (max 2 MB)
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.md,.txt,application/json,text/markdown,text/plain"
          className="sr-only"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) void readFile(picked);
            e.target.value = "";
          }}
        />
        <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
          Choose File
        </Button>
      </div>

      {fileError && <p role="alert" className="text-xs text-destructive">{fileError}</p>}

      <Textarea
        value={rawText}
        onChange={(e) => { setRawText(e.target.value); setConfirmReplace(false); setActionError(null); }}
        rows={5}
        placeholder="Or paste raw AI output (JSON, fenced code block, or ## Markdown outline)…"
        aria-label="Paste pathtree JSON or Markdown"
        className="font-mono text-xs"
      />

      {preview && !preview.ok && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {preview.error}
        </div>
      )}

      {preview?.ok && (
        <ImportDryRunPreview
          title={preview.compiled.title || "Imported Roadmap"}
          source={preview.source}
          counts={preview.counts}
          mergeDiff={preview.merged?.diff}
          warnings={preview.warnings}
        />
      )}

      {actionError && <p role="alert" className="text-xs text-destructive">{actionError}</p>}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button type="button" size="sm" disabled={!preview?.ok || isPending} onClick={handleCreateNew} className="min-h-10 gap-1.5 sm:min-h-9">
          {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
          Create New Roadmap
        </Button>

        {canEdit && onApplyCanvas && (
          <>
            <Button type="button" variant="outline" size="sm" disabled={!preview?.ok || isPending} onClick={() => preview?.ok && preview.merged && applyCanvas(preview.merged.canvas)} className="min-h-10 gap-1.5 sm:min-h-9">
              <Merge className="size-3.5" />
              Smart Merge
            </Button>
            <Button
              type="button"
              variant={confirmReplace ? "destructive" : "ghost"}
              size="sm"
              disabled={!preview?.ok || isPending}
              onClick={() => {
                if (!preview?.ok) return;
                if (!confirmReplace) { setConfirmReplace(true); return; }
                applyCanvas(preview.compiled.canvas);
              }}
              className="min-h-10 gap-1.5 sm:min-h-9"
            >
              <Replace className="size-3.5" />
              {confirmReplace ? "Confirm Replace (Undoable)" : "Replace Canvas"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
