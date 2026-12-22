"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { Calendar, Check, CheckSquare, Circle, Link2, Minus, Play, Plus } from "lucide-react";
import { CANVAS_COLOR_META } from "@/lib/canvas-utils";
import {
  formatTargetDateCountdown,
  type NodeStatus,
} from "@/lib/roadmap-utils";
import type { CanvasHandleId, CanvasNodeData } from "@/lib/schemas/canvas";
import { SketchRoughSvg } from "@/components/canvas/SketchRoughSvg";

export interface SketchNodeExtra extends CanvasNodeData {
  canEdit?: boolean;
  todayIso?: string;
  onSprout?: (sourceNodeId: string, direction: CanvasHandleId) => void;
  onToggleDone?: (nodeId: string) => void;
  onCommitTitle?: (nodeId: string, nextTitle: string) => void;
  [key: string]: unknown;
}

export type SketchFlowNode = Node<SketchNodeExtra, "sketch">;

const SPROUT_BUTTONS: {
  direction: CanvasHandleId;
  className: string;
  label: string;
}[] = [
  { direction: "top", className: "-top-8 left-1/2 -translate-x-1/2", label: "Add node above" },
  { direction: "right", className: "top-1/2 -right-8 -translate-y-1/2", label: "Add node to the right" },
  { direction: "bottom", className: "-bottom-8 left-1/2 -translate-x-1/2", label: "Add node below" },
  { direction: "left", className: "top-1/2 -left-8 -translate-y-1/2", label: "Add node to the left" },
];

const HANDLE_CLS =
  "!size-2.5 !border-[1.5px] !border-sketch-ink !bg-card transition-transform hover:!scale-125";

function SketchNodeComponent({ id, data, selected }: NodeProps<SketchFlowNode>) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(data.title);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const colorMeta = CANVAS_COLOR_META[data.color] ?? CANVAS_COLOR_META.cream;
  const status = data.status as NodeStatus;
  const doneTasks = data.tasks.filter((t) => t.isCompleted).length;
  const countdown = formatTargetDateCountdown(data.dueDate, data.todayIso);

  function commitEdit() {
    const trimmed = draftTitle.trim();
    setEditing(false);
    if (trimmed && trimmed !== data.title) {
      data.onCommitTitle?.(id, trimmed);
    } else {
      setDraftTitle(data.title);
    }
  }

  return (
    <div
      className={`group relative min-w-52 max-w-68 sketch-wobble sketch-shadow transition-transform duration-150 ${
        colorMeta.bgClass
      } ${colorMeta.textClass} ${selected ? "ring-2 ring-ring ring-offset-2 ring-offset-canvas-bg" : ""} ${
        status === "skipped" ? "opacity-70" : ""
      }`}
    >
      <SketchRoughSvg
        id={id}
        strokeVar={colorMeta.borderCssVar}
        strokeWidth={data.isMilestone ? 2.2 : 1.6}
        roughness={data.isMilestone ? 1.15 : 0.95}
      />

      <Handle id="top" type="source" position={Position.Top} className={HANDLE_CLS} />
      <Handle id="top-t" type="target" position={Position.Top} className="!size-2 !opacity-0" />
      <Handle id="right" type="source" position={Position.Right} className={HANDLE_CLS} />
      <Handle id="right-t" type="target" position={Position.Right} className="!size-2 !opacity-0" />
      <Handle id="bottom" type="source" position={Position.Bottom} className={HANDLE_CLS} />
      <Handle id="bottom-t" type="target" position={Position.Bottom} className="!size-2 !opacity-0" />
      <Handle id="left" type="source" position={Position.Left} className={HANDLE_CLS} />
      <Handle id="left-t" type="target" position={Position.Left} className="!size-2 !opacity-0" />

      {data.canEdit && data.onSprout && (
        <div
          className={`transition-opacity duration-150 ${
            selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
          }`}
        >
          {SPROUT_BUTTONS.map((btn) => (
            <button
              key={btn.direction}
              type="button"
              aria-label={btn.label}
              onClick={(e) => {
                e.stopPropagation();
                data.onSprout?.(id, btn.direction);
              }}
              className={`nodrag nopan absolute z-20 flex size-6 items-center justify-center rounded-full border border-sketch-ink bg-card text-foreground sketch-shadow-sm transition-transform hover:scale-110 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${btn.className}`}
            >
              <Plus className="size-3.5" />
            </button>
          ))}
        </div>
      )}

      {status === "done" && (
        <span className="pointer-events-none absolute -top-2.5 -right-2 rotate-6 rounded border border-status-done-border bg-status-done px-1.5 py-0.5 font-hand text-[10px] font-bold tracking-wider text-status-done-fg uppercase">
          Done
        </span>
      )}
      {status === "in_progress" && (
        <span className="pointer-events-none absolute -top-2.5 -right-2 -rotate-3 rounded border border-status-progress-border bg-status-progress px-1.5 py-0.5 font-hand text-[10px] font-bold tracking-wider text-status-progress-fg uppercase">
          WIP
        </span>
      )}

      <div className="relative z-10 flex flex-col gap-2 px-3.5 py-3">
        <div className="flex items-start gap-2">
          {data.canEdit && data.onToggleDone && (
            <button
              type="button"
              aria-label={status === "done" ? `Mark ${data.title} pending` : `Mark ${data.title} done`}
              onClick={(e) => {
                e.stopPropagation();
                data.onToggleDone?.(id);
              }}
              className="nodrag nopan mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-current/40 transition-colors hover:bg-current/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {status === "done" ? (
                <Check className="size-3.5 stroke-[2.5]" />
              ) : status === "in_progress" ? (
                <Play className="size-2.5 fill-current" />
              ) : status === "skipped" ? (
                <Minus className="size-3" />
              ) : (
                <Circle className="size-3 opacity-40" />
              )}
            </button>
          )}

          {editing ? (
            <input
              ref={inputRef}
              value={draftTitle}
              maxLength={140}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") commitEdit();
                if (e.key === "Escape") {
                  setDraftTitle(data.title);
                  setEditing(false);
                }
              }}
              className="nodrag nopan w-full rounded border border-current/40 bg-background/80 px-1.5 py-0.5 font-hand text-sm font-semibold text-foreground outline-none focus:ring-2 focus:ring-ring"
            />
          ) : (
            <div
              onDoubleClick={(e) => {
                if (!data.canEdit) return;
                e.stopPropagation();
                setDraftTitle(data.title);
                setEditing(true);
              }}
              className={`min-w-0 flex-1 break-words font-hand leading-snug ${
                data.isMilestone ? "text-[15px] font-bold" : "text-sm font-semibold"
              } ${status === "done" || status === "skipped" ? "line-through opacity-75" : ""}`}
            >
              {data.title}
            </div>
          )}
        </div>

        {(data.tasks.length > 0 || data.links.length > 0 || countdown) && (
          <div className="flex flex-wrap items-center gap-2 font-sans text-[11px] opacity-80">
            {data.tasks.length > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <CheckSquare className="size-3" />
                {doneTasks}/{data.tasks.length}
              </span>
            )}
            {data.links.length > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Link2 className="size-3" />
                {data.links.length}
              </span>
            )}
            {countdown && (
              <span className={`inline-flex items-center gap-1 ${countdown.isOverdue ? "font-semibold text-destructive" : ""}`}>
                <Calendar className="size-3" />
                {countdown.label}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export const SketchNode = memo(SketchNodeComponent);
