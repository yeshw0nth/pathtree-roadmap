"use client";

import { useEffect, useRef, useState } from "react";
import { Handle, Position, useUpdateNodeInternals } from "@xyflow/react";
import {
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Circle,
  Link2,
  Minus,
  Play,
  Plus,
} from "lucide-react";
import { CANVAS_COLOR_META } from "@/lib/canvas-utils";
import { formatTargetDateCountdown, type NodeStatus } from "@/lib/roadmap-utils";
import type { CanvasHandleId } from "@/lib/schemas/canvas";
import { Stamp } from "@/components/ui/stamp";
import { InlineNodeChecklist } from "@/components/canvas/InlineNodeChecklist";
import { RoadmapNodeMiniBar } from "@/components/canvas/RoadmapNodeMiniBar";
import { SketchRoughSvg } from "@/components/canvas/SketchRoughSvg";
import type { SketchNodeExtra } from "@/components/canvas/SketchNode";

interface SketchRoadmapNodeViewProps {
  id: string;
  data: SketchNodeExtra;
  selected: boolean;
}

const SPROUT_BUTTONS: { direction: CanvasHandleId; className: string; label: string }[] = [
  { direction: "top", className: "-top-8 left-1/2 -translate-x-1/2", label: "Add node above" },
  { direction: "right", className: "top-1/2 -right-8 -translate-y-1/2", label: "Add node to the right" },
  { direction: "bottom", className: "-bottom-8 left-1/2 -translate-x-1/2", label: "Add node below" },
  { direction: "left", className: "top-1/2 -left-8 -translate-y-1/2", label: "Add node to the left" },
];

export function SketchRoadmapNodeView({ id, data, selected }: SketchRoadmapNodeViewProps) {
  const [localEditing, setLocalEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const updateNodeInternals = useUpdateNodeInternals();
  const editing = localEditing || (Boolean(data.autoFocusTitle) && Boolean(data.canEdit));
  const expanded = Boolean(data.expanded);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  // Recalculate attached wire anchor positions whenever inline checklist height changes.
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => updateNodeInternals(id));
    return () => window.cancelAnimationFrame(raf);
  }, [expanded, data.tasks.length, id, updateNodeInternals]);

  const colorMeta = CANVAS_COLOR_META[data.color] ?? CANVAS_COLOR_META.cream;
  const status = data.status as NodeStatus;
  const doneTasks = data.tasks.filter((t) => t.isCompleted).length;
  const countdown = formatTargetDateCountdown(data.dueDate, data.todayIso);

  const handleCls = `size-2.5! border-[1.5px]! border-sketch-ink! bg-card! transition-all hover:scale-125! ${
    selected ? "opacity-90!" : "opacity-25! group-hover:opacity-95! group-focus-within:opacity-95!"
  }`;

  function commitEdit(raw: string) {
    const trimmed = raw.trim();
    setLocalEditing(false);
    data.onClearAutoFocus?.();
    if (trimmed && trimmed !== data.title) {
      data.onCommitTitle?.(id, trimmed);
    }
  }

  return (
    <div
      style={{ opacity: data.dimmed ? 0.18 : status === "skipped" ? 0.72 : 1 }}
      className={`group relative sketch-wobble sketch-shadow transition-opacity duration-150 ${
        expanded ? "w-68 max-w-80 sm:w-76" : "min-w-52 max-w-68"
      } ${colorMeta.bgClass} ${colorMeta.textClass} ${
        selected ? "ring-2 ring-ring ring-offset-2 ring-offset-canvas-bg" : ""
      }`}
    >
      <SketchRoughSvg
        id={id}
        strokeVar={colorMeta.borderCssVar}
        strokeWidth={data.isMilestone ? 2.2 : 1.6}
        roughness={data.isMilestone ? 1.15 : 0.95}
      />

      {selected && (
        <RoadmapNodeMiniBar
          nodeId={id} color={data.color} status={status} canEdit={Boolean(data.canEdit)}
          onOpenDetails={() => data.onOpenDetails?.(id)}
          onToggleDone={() => data.onToggleDone?.(id)}
          onPickColor={(c) => data.onUpdateData?.(id, { color: c })}
          onOpenStampPicker={() => data.onOpenStampPicker?.(id)}
          onFocusBranch={() => data.onFocusBranch?.(id)}
          onOpenMenu={(x, y) => data.onOpenMenu?.(id, x, y)}
        />
      )}

      <Handle id="top" type="source" position={Position.Top} className={handleCls} />
      <Handle id="top-t" type="target" position={Position.Top} className="size-2! opacity-0!" />
      <Handle id="right" type="source" position={Position.Right} className={handleCls} />
      <Handle id="right-t" type="target" position={Position.Right} className="size-2! opacity-0!" />
      <Handle id="bottom" type="source" position={Position.Bottom} className={handleCls} />
      <Handle id="bottom-t" type="target" position={Position.Bottom} className="size-2! opacity-0!" />
      <Handle id="left" type="source" position={Position.Left} className={handleCls} />
      <Handle id="left-t" type="target" position={Position.Left} className="size-2! opacity-0!" />

      {data.canEdit && data.onSprout && (
        <div className={`transition-opacity duration-150 ${selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"}`}>
          {SPROUT_BUTTONS.map((btn) => (
            <button
              key={btn.direction} type="button" aria-label={btn.label}
              onClick={(e) => { e.stopPropagation(); data.onSprout?.(id, btn.direction); }}
              className={`nodrag nopan absolute z-20 flex size-6 items-center justify-center rounded-full border border-sketch-ink bg-card text-foreground sketch-shadow-sm transition-transform hover:scale-110 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${btn.className}`}
            >
              <Plus className="size-3.5" />
            </button>
          ))}
        </div>
      )}

      {data.stampKey ? (
        <div className="pointer-events-none absolute -top-4 -right-3 z-20 rotate-6">
          <Stamp name={data.stampKey} w={74} seed={`${id}-stamp`} />
        </div>
      ) : status === "done" ? (
        <span className="pointer-events-none absolute -top-2.5 -right-2 z-20 rotate-6 rounded border border-status-done-border bg-status-done px-1.5 py-0.5 font-hand text-[10px] font-bold tracking-wider text-status-done-fg uppercase">
          Done
        </span>
      ) : status === "in_progress" ? (
        <span className="pointer-events-none absolute -top-2.5 -right-2 z-20 -rotate-3 rounded border border-status-progress-border bg-status-progress px-1.5 py-0.5 font-hand text-[10px] font-bold tracking-wider text-status-progress-fg uppercase">
          WIP
        </span>
      ) : null}

      <div className="relative z-10 flex flex-col gap-2 px-3.5 py-3">
        <div className="flex items-start gap-2">
          {data.canEdit && data.onToggleDone && (
            <button
              type="button"
              aria-label={status === "done" ? `Mark ${data.title} pending` : `Mark ${data.title} done`}
              onClick={(e) => { e.stopPropagation(); data.onToggleDone?.(id); }}
              className="nodrag nopan mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-current/40 transition-colors hover:bg-current/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {status === "done" ? <Check className="size-3.5 stroke-[2.5]" /> : status === "in_progress" ? <Play className="size-2.5 fill-current" /> : status === "skipped" ? <Minus className="size-3" /> : <Circle className="size-3 opacity-40" />}
            </button>
          )}

          {editing ? (
            <input
              ref={inputRef} defaultValue={data.title} maxLength={140}
              onBlur={(e) => commitEdit(e.currentTarget.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") commitEdit(e.currentTarget.value);
                if (e.key === "Escape") { setLocalEditing(false); data.onClearAutoFocus?.(); }
              }}
              className="nodrag nopan w-full rounded border border-current/40 bg-background/85 px-1.5 py-0.5 font-hand text-sm font-semibold text-foreground outline-none focus:ring-2 focus:ring-ring"
            />
          ) : (
            <div
              onDoubleClick={(e) => { if (!data.canEdit) return; e.stopPropagation(); setLocalEditing(true); }}
              className={`min-w-0 flex-1 break-words font-hand leading-snug ${data.isMilestone ? "text-[15px] font-bold" : "text-sm font-semibold"} ${
                status === "done" || status === "skipped" ? "line-through opacity-75" : ""
              }`}
            >
              {data.title}
            </div>
          )}

          {(data.tasks.length > 0 || expanded) && (
            <button
              type="button"
              aria-label={expanded ? "Collapse checklist" : "Expand checklist"}
              aria-expanded={expanded}
              onClick={(e) => { e.stopPropagation(); data.onToggleExpand?.(id); }}
              className="nodrag nopan mt-0.5 flex size-5 shrink-0 items-center justify-center rounded opacity-65 hover:bg-current/10 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            </button>
          )}
        </div>

        {(data.tasks.length > 0 || data.links.length > 0 || countdown) && (
          <div className="flex flex-wrap items-center gap-2 font-sans text-[11px] opacity-85">
            {data.tasks.length > 0 && (
              <button
                type="button"
                aria-label={`${doneTasks} of ${data.tasks.length} tasks done. ${expanded ? "Collapse" : "Expand"} checklist`}
                onClick={(e) => { e.stopPropagation(); data.onToggleExpand?.(id); }}
                className="nodrag nopan inline-flex items-center gap-1 rounded-full border border-current/25 bg-background/50 px-1.5 py-0.5 tabular-nums transition-colors hover:bg-background/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <CheckSquare className="size-3" />
                {doneTasks}/{data.tasks.length}
              </button>
            )}
            {data.links.length > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Link2 className="size-3" />{data.links.length}
              </span>
            )}
            {countdown && (
              <span className={`inline-flex items-center gap-1 ${countdown.isOverdue ? "font-semibold text-destructive" : ""}`}>
                <Calendar className="size-3" />{countdown.label}
              </span>
            )}
          </div>
        )}

        {expanded && (
          <InlineNodeChecklist
            nodeId={id}
            tasks={data.tasks}
            canEdit={Boolean(data.canEdit)}
            onToggleTask={(nId, tId) => data.onToggleTask?.(nId, tId)}
            onAddTask={(nId, title) => data.onAddTask?.(nId, title)}
            onDeleteTask={(nId, tId) => data.onDeleteTask?.(nId, tId)}
          />
        )}
      </div>
    </div>
  );
}
