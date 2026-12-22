"use client";

import { memo, useEffect, useRef } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import rough from "roughjs";
import { Trash2 } from "lucide-react";
import { hashStringToSeed } from "@/lib/canvas-utils";
import type { ConnectorStyle } from "@/lib/roadmap-utils";

export interface SketchEdgeData {
  style: ConnectorStyle;
  label?: string;
  canEdit?: boolean;
  onToggleStyle?: (edgeId: string) => void;
  onDeleteEdge?: (edgeId: string) => void;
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
  const edgeStyle: ConnectorStyle = data?.style === "dotted" ? "dotted" : "solid";

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 18,
  });

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    while (group.firstChild) {
      group.removeChild(group.firstChild);
    }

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

  return (
    <>
      {/* Subtle fallback stroke keeps edges visible even before roughjs draws,
          plus wide transparent hit target for effortless clicking. */}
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
        style={{ stroke: "transparent", strokeWidth: 16 }}
      />
      <g ref={groupRef} className="pointer-events-none" />

      {selected && data?.canEdit && (
        <EdgeLabelRenderer>
          <div
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            }}
            className="nodrag nopan pointer-events-auto absolute flex items-center gap-1 rounded-full border border-border bg-card px-2 py-1 text-[11px] sketch-shadow-sm"
          >
            <button
              type="button"
              onClick={() => data.onToggleStyle?.(id)}
              className="rounded px-1.5 py-0.5 font-medium text-foreground hover:bg-muted"
            >
              {edgeStyle === "dotted" ? "Make Solid" : "Make Dotted"}
            </button>
            <button
              type="button"
              aria-label="Delete connection"
              onClick={() => data.onDeleteEdge?.(id)}
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const SketchEdge = memo(SketchEdgeComponent);
