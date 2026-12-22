"use client";

import { useState } from "react";
import { Download, FileImage, FileCode2, Loader2 } from "lucide-react";
import { downloadPosterPng, downloadPosterSvg } from "@/lib/poster-export";
import type { CanvasData } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";

interface ExportPosterButtonProps {
  title: string;
  canvas: CanvasData;
}

export function ExportPosterButton({ title, canvas }: ExportPosterButtonProps) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  function getActiveTheme(): "light" | "dark" {
    if (typeof document === "undefined") return "light";
    return document.documentElement.classList.contains("dark") ? "dark" : "light";
  }

  async function handlePng() {
    setExporting(true);
    await downloadPosterPng(title, canvas, getActiveTheme());
    setExporting(false);
    setOpen(false);
  }

  return (
    <div className="relative">
      <Button
        type="button"
        variant={open ? "secondary" : "ghost"}
        size="icon-sm"
        aria-label="Export roadmap poster"
        title="Export Poster (SVG / PNG)"
        onClick={() => setOpen((prev) => !prev)}
      >
        {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
      </Button>

      {open && (
        <div
          role="menu"
          className="absolute top-10 right-0 z-40 flex w-44 flex-col gap-0.5 rounded-xl border border-sketch-ink/35 bg-popover p-1.5 text-popover-foreground sketch-wobble sketch-shadow"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              downloadPosterSvg(title, canvas, getActiveTheme());
              setOpen(false);
            }}
            className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-hand text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FileCode2 className="size-4 shrink-0" />
            Download SVG
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={exporting}
            onClick={() => void handlePng()}
            className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-hand text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <FileImage className="size-4 shrink-0" />
            Download PNG
          </button>
        </div>
      )}
    </div>
  );
}
