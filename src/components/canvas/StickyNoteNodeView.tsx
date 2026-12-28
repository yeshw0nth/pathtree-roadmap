"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, MoreHorizontal, Palette, Pin, PinOff } from "lucide-react";
import { Tape } from "@/components/ui/tape";
import { CANVAS_COLOR_META } from "@/lib/canvas-utils";
import { CANVAS_NODE_COLORS } from "@/lib/schemas/canvas";
import type { SketchNodeExtra } from "@/components/canvas/SketchNode";

interface StickyNoteNodeViewProps {
  id: string;
  data: SketchNodeExtra;
  selected: boolean;
}

export function StickyNoteNodeView({ id, data, selected }: StickyNoteNodeViewProps) {
  const [editing, setEditing] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const combinedInitial = data.notesMd ? `${data.title}\n${data.notesMd}` : data.title;
  const [draft, setDraft] = useState(combinedInitial);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (editing) {
      areaRef.current?.focus();
      areaRef.current?.select();
    }
  }, [editing]);

  const colorMeta = CANVAS_COLOR_META[data.color] ?? CANVAS_COLOR_META.butter;
  const rot = data.isPinnedStraight ? 0 : data.rotationDeg ?? 0;

  function commitText() {
    setEditing(false);
    const cleaned = draft.trim();
    if (!cleaned) {
      setDraft(combinedInitial);
      return;
    }
    const lines = cleaned.split(/\r?\n/);
    const nextTitle = (lines[0] ?? "Quick note…").trim().slice(0, 140) || "Quick note…";
    const nextNotes = lines.slice(1).join("\n").trim();
    if (nextTitle !== data.title || nextNotes !== data.notesMd) {
      data.onUpdateData?.(id, { title: nextTitle, notesMd: nextNotes });
    }
  }

  return (
    <div
      style={{
        transform: `rotate(${rot}deg)`,
        opacity: data.dimmed ? 0.18 : 1,
      }}
      className={`group relative flex min-h-36 w-52 flex-col rounded-sm border border-sketch-ink/25 p-3.5 pt-5 transition-opacity duration-150 sketch-shadow ${colorMeta.bgClass} ${colorMeta.textClass} ${
        selected ? "ring-2 ring-ring ring-offset-2 ring-offset-canvas-bg" : ""
      }`}
    >
      <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2">
        <Tape kind="masking" length={52} height={14} seed={`${id}-tape`} />
      </div>

      {selected && data.canEdit && (
        <div className="nodrag nopan absolute -top-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-border bg-card/95 px-1.5 py-0.5 text-foreground backdrop-blur-xs sketch-shadow-sm">
          <button
            type="button"
            title="Promote to Roadmap Node"
            aria-label="Promote sticky to roadmap node"
            onClick={(e) => {
              e.stopPropagation();
              data.onPromoteSticky?.(id);
            }}
            className="flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium hover:bg-muted"
          >
            <ArrowUpRight className="size-3.5" />
            <span>Promote</span>
          </button>
          <button
            type="button"
            title="Pastel Color"
            aria-label="Change sticky color"
            onClick={(e) => {
              e.stopPropagation();
              setColorOpen((o) => !o);
            }}
            className="flex size-7 items-center justify-center rounded-full hover:bg-muted"
          >
            <Palette className="size-3.5" />
          </button>
          <button
            type="button"
            title={data.isPinnedStraight ? "Restore tilt" : "Pin straight"}
            aria-label={data.isPinnedStraight ? "Restore playful tilt" : "Pin straight"}
            onClick={(e) => {
              e.stopPropagation();
              data.onUpdateData?.(id, { isPinnedStraight: !data.isPinnedStraight });
            }}
            className="flex size-7 items-center justify-center rounded-full hover:bg-muted"
          >
            {data.isPinnedStraight ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
          </button>
          <button
            type="button"
            title="More options"
            aria-label="More options"
            onClick={(e) => {
              e.stopPropagation();
              data.onOpenMenu?.(id, e.clientX, e.clientY);
            }}
            className="flex size-7 items-center justify-center rounded-full hover:bg-muted"
          >
            <MoreHorizontal className="size-3.5" />
          </button>
        </div>
      )}

      {selected && colorOpen && data.canEdit && (
        <div className="nodrag nopan absolute -top-21 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-card px-2 py-1 sketch-shadow-sm">
          {CANVAS_NODE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Set sticky color ${CANVAS_COLOR_META[c].label}`}
              onClick={(e) => {
                e.stopPropagation();
                data.onUpdateData?.(id, { color: c });
                setColorOpen(false);
              }}
              className={`size-5 rounded-full border transition-transform hover:scale-110 ${CANVAS_COLOR_META[c].swatchClass} ${
                data.color === c ? "ring-2 ring-ring ring-offset-1 ring-offset-card" : ""
              }`}
            />
          ))}
        </div>
      )}

      {editing ? (
        <textarea
          ref={areaRef}
          value={draft}
          rows={5}
          maxLength={2000}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitText}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") {
              setDraft(combinedInitial);
              setEditing(false);
            }
          }}
          className="nodrag nopan nowheel w-full flex-1 resize-none rounded border border-current/30 bg-background/70 p-1.5 font-hand text-sm leading-snug text-foreground outline-none focus:ring-2 focus:ring-ring"
        />
      ) : (
        <div
          onDoubleClick={(e) => {
            if (!data.canEdit) return;
            e.stopPropagation();
            setDraft(combinedInitial);
            setEditing(true);
          }}
          className="flex-1 whitespace-pre-wrap break-words font-hand text-sm leading-snug"
        >
          <p className="font-semibold">{data.title}</p>
          {data.notesMd && <p className="mt-1 text-xs opacity-85">{data.notesMd}</p>}
        </div>
      )}

      {data.canEdit && (
        <span className="mt-2 self-end font-type text-[9px] tracking-wider uppercase opacity-50">
          Double-click to edit
        </span>
      )}
    </div>
  );
}
