"use client";

import { memo, useEffect, useRef, useState } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  Position,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import rough from "roughjs";
import { hashStringToSeed } from "@/lib/canvas-utils";
import type { ConnectorStyle } from "@/lib/roadmap-utils";

export interface SketchEdgeData {
  style: ConnectorStyle;
  label?: string;
  canEdit?: boolean;
  dimmed?: boolean;
  onUpdateLabel?: (edgeId: string, nextLabel: string) => void;
  onToggleStyle?: (edgeId: string) => void;
  onDeleteEdge?: (edgeId: string) => void;
  editingLabel?: boolean;
  onFinishLabelEdit?: () => void;
  [key: string]: unknown;
}

export type SketchFlowEdge = Edge<SketchEdgeData, "sketch">;

function SketchEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps<SketchFlowEdge>) {
  const groupRef = useRef<SVGGElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [localEditing, setLocalEditing] = useState(false);

  const edgeStyle: ConnectorStyle = data?.style === "dotted" ? "dotted" : "solid";
  const isEditing = localEditing || Boolean(data?.editingLabel);
  const dimmed = Boolean(data?.dimmed);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  const isSameSideChannel =
    (sourcePosition === Position.Left && targetPosition === Position.Left) ||
    (sourcePosition === Position.Right && targetPosition === Position.Right);

  let edgePath: string;
  let labelX: number;
  let labelY: number;

  if (isSameSideChannel) {
    // Route cross-edges down an outer side channel so they never slice behind intermediate cards.
    const dir = sourcePosition === Position.Left ? -1 : 1;
    const outerX =
      dir < 0
        ? Math.min(sourceX, targetX) - 110
        : Math.max(sourceX, targetX) + 110;
    const r = 18;
    const vDir = targetY >= sourceY ? 1 : -1;
    edgePath = [
      `M ${sourceX} ${sourceY}`,
      `L ${outerX - dir * r} ${sourceY}`,
      `Q ${outerX} ${sourceY} ${outerX} ${sourceY + vDir * r}`,
      `L ${outerX} ${targetY - vDir * r}`,
      `Q ${outerX} ${targetY} ${outerX - dir * r} ${targetY}`,
      `L ${targetX} ${targetY}`,
    ].join(" ");
    labelX = outerX;
    labelY = (sourceY + targetY) / 2;
  } else {
    [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX,
      sourceY,
      targetX,
      targetY,
      sourcePosition,
      targetPosition,
      borderRadius: 18,
    });
  }

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    while (group.firstChild) group.removeChild(group.firstChild);
    const svgEl = group.ownerSVGElement;
    if (!svgEl) return;

    const rc = rough.svg(svgEl);
    const drawn = rc.path(edgePath, {
      seed: hashStringToSeed(id),
      stroke: selected ? "var(--ring)" : "var(--sketch-ink)",
      strokeWidth: selected ? 2.4 : 1.7,
      roughness: 0.85,
      bowing: 0.7,
      strokeLineDash: edgeStyle === "dotted" ? [6, 6] : undefined,
      fill: "none",
    });
    group.appendChild(drawn);
  }, [edgePath, id, edgeStyle, selected]);

  function commitLabel(raw: string) {
    const trimmed = raw.trim().slice(0, 60);
    setLocalEditing(false);
    data?.onFinishLabelEdit?.();
    if (trimmed !== (data?.label ?? "")) {
      data?.onUpdateLabel?.(id, trimmed);
    }
  }

  return (
    <g style={{ opacity: dimmed ? 0.18 : 1, transition: "opacity 180ms ease" }}>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: selected ? "var(--ring)" : "var(--sketch-ink)",
          strokeWidth: selected ? 2.4 : 1.7,
          strokeOpacity: 0.45,
          strokeDasharray: edgeStyle === "dotted" ? "6 6" : undefined,
        }}
      />
      <BaseEdge
        id={`${id}-hit`}
        path={edgePath}
        style={{ stroke: "transparent", strokeWidth: 18 }}
      />
      <g ref={groupRef} className="pointer-events-none" />

      {(isEditing || data?.label) && (
        <EdgeLabelRenderer>
          <div
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              opacity: dimmed ? 0.2 : 1,
            }}
            className="nodrag nopan pointer-events-auto absolute"
            onDoubleClick={(e) => {
              if (!data?.canEdit) return;
              e.stopPropagation();
              setLocalEditing(true);
            }}
          >
            {isEditing ? (
              <input
                ref={inputRef}
                defaultValue={data?.label ?? ""}
                maxLength={60}
                onBlur={(e) => commitLabel(e.currentTarget.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") commitLabel(e.currentTarget.value);
                  if (e.key === "Escape") {
                    setLocalEditing(false);
                    data?.onFinishLabelEdit?.();
                  }
                }}
                placeholder="Label…"
                aria-label="Edge wire label"
                className="w-28 rounded-full border border-sketch-ink bg-card px-2.5 py-0.5 text-center font-hand text-xs text-foreground outline-none focus:ring-2 focus:ring-ring sketch-shadow-sm"
              />
            ) : (
              <span
                className={`inline-flex max-w-36 truncate rounded-full border border-sketch-ink/40 bg-card/95 px-2 py-0.5 font-hand text-[11px] font-medium text-foreground sketch-shadow-sm ${
                  data?.canEdit ? "cursor-text" : ""
                }`}
              >
                {data?.label}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}

export const SketchEdge = memo(SketchEdgeComponent);
