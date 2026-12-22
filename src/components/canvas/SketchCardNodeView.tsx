"use client";

import { useRef, useState } from "react";
import { Download, Eraser, MoreHorizontal, Undo2 } from "lucide-react";
import { Tape } from "@/components/ui/tape";
import {
  MAX_SKETCH_POINTS_PER_STROKE,
  MAX_SKETCH_SERIALIZED_BYTES,
  MAX_SKETCH_STROKES,
  type CanvasSketchData,
  type CanvasSketchStroke,
} from "@/lib/schemas/canvas";
import type { SketchNodeExtra } from "@/components/canvas/SketchNode";

interface SketchCardNodeViewProps {
  id: string;
  data: SketchNodeExtra;
  selected: boolean;
}

const PEN_COLORS = [
  { label: "Ink", value: "var(--ll-ink)" },
  { label: "Red", value: "var(--ll-red)" },
  { label: "Green", value: "var(--ll-green)" },
  { label: "Blue", value: "var(--ll-ink-you)" },
];

function pointsToPath(points: ReadonlyArray<[number, number]>): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const [x, y] = points[0];
    return `M ${x} ${y} L ${x + 0.1} ${y + 0.1}`;
  }
  return points
    .map(([x, y], idx) => `${idx === 0 ? "M" : "L"} ${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`)
    .join(" ");
}

function downloadSketchSvg(sketch: CanvasSketchData, filename: string) {
  const paths = sketch.strokes
    .map(
      (s) =>
        `<path d="${pointsToPath(s.points)}" fill="none" stroke="${s.color}" stroke-width="${s.width}" stroke-linecap="round" stroke-linejoin="round" />`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sketch.viewWidth} ${sketch.viewHeight}" width="${sketch.viewWidth}" height="${sketch.viewHeight}">${paths}</svg>`;
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export function SketchCardNodeView({ id, data, selected }: SketchCardNodeViewProps) {
  const sketch: CanvasSketchData = data.sketch ?? {
    viewWidth: 260,
    viewHeight: 160,
    strokes: [],
  };
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [penColor, setPenColor] = useState(PEN_COLORS[0].value);
  const [activeStroke, setActiveStroke] = useState<CanvasSketchStroke | null>(null);
  const [limitNotice, setLimitNotice] = useState<string | null>(null);

  const rot = data.isPinnedStraight ? 0 : data.rotationDeg ?? 0;

  function toSvgPoint(e: React.PointerEvent<SVGSVGElement>): [number, number] | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = ((e.clientX - rect.left) / rect.width) * sketch.viewWidth;
    const y = ((e.clientY - rect.top) / rect.height) * sketch.viewHeight;
    return [
      Math.round(Math.min(sketch.viewWidth, Math.max(0, x)) * 10) / 10,
      Math.round(Math.min(sketch.viewHeight, Math.max(0, y)) * 10) / 10,
    ];
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!data.canEdit || e.button !== 0) return;
    e.stopPropagation();
    if (sketch.strokes.length >= MAX_SKETCH_STROKES) {
      setLimitNotice(`Sketch limit reached (${MAX_SKETCH_STROKES} strokes).`);
      return;
    }
    const pt = toSvgPoint(e);
    if (!pt) return;
    setLimitNotice(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveStroke({ color: penColor, width: 2.4, points: [pt] });
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!activeStroke) return;
    e.stopPropagation();
    const pt = toSvgPoint(e);
    if (!pt) return;
    const prev = activeStroke.points[activeStroke.points.length - 1];
    if (prev && Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) < 3) return;
    if (activeStroke.points.length >= MAX_SKETCH_POINTS_PER_STROKE) return;
    setActiveStroke({ ...activeStroke, points: [...activeStroke.points, pt] });
  }

  function handlePointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (!activeStroke) return;
    e.stopPropagation();
    const nextSketch: CanvasSketchData = {
      ...sketch,
      strokes: [...sketch.strokes, activeStroke],
    };
    setActiveStroke(null);
    if (JSON.stringify(nextSketch).length > MAX_SKETCH_SERIALIZED_BYTES) {
      setLimitNotice("Sketch storage limit reached (32 KB). Clear or undo a stroke.");
      return;
    }
    data.onUpdateData?.(id, { sketch: nextSketch });
  }

  return (
    <div
      style={{ transform: `rotate(${rot}deg)`, opacity: data.dimmed ? 0.18 : 1 }}
      className={`group relative flex w-72 flex-col gap-1.5 rounded-xl border border-sketch-ink/35 bg-card p-2.5 pt-4 sketch-shadow transition-opacity duration-150 ${
        selected ? "ring-2 ring-ring ring-offset-2 ring-offset-canvas-bg" : ""
      }`}
    >
      <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2">
        <Tape kind="washi-stripes" length={48} height={12} seed={`${id}-sk-tape`} />
      </div>

      <div className="flex items-center justify-between gap-2 px-1">
        <span className="truncate font-hand text-xs font-bold text-foreground">{data.title}</span>
        <div className="nodrag nopan flex items-center gap-1">
          {data.canEdit &&
            PEN_COLORS.map((pen) => (
              <button
                key={pen.label}
                type="button"
                aria-label={`${pen.label} pen`}
                onClick={(e) => {
                  e.stopPropagation();
                  setPenColor(pen.value);
                }}
                style={{ backgroundColor: pen.value }}
                className={`size-3.5 rounded-full border border-card transition-transform hover:scale-125 ${
                  penColor === pen.value ? "ring-2 ring-ring ring-offset-1 ring-offset-card" : ""
                }`}
              />
            ))}
          {data.canEdit && (
            <>
              <button
                type="button"
                aria-label="Undo last stroke"
                disabled={sketch.strokes.length === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  setLimitNotice(null);
                  data.onUpdateData?.(id, {
                    sketch: { ...sketch, strokes: sketch.strokes.slice(0, -1) },
                  });
                }}
                className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
              >
                <Undo2 className="size-3" />
              </button>
              <button
                type="button"
                aria-label="Clear sketch"
                disabled={sketch.strokes.length === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  setLimitNotice(null);
                  data.onUpdateData?.(id, { sketch: { ...sketch, strokes: [] } });
                }}
                className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-40"
              >
                <Eraser className="size-3" />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label="Download sketch SVG"
            onClick={(e) => {
              e.stopPropagation();
              downloadSketchSvg(sketch, data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "sketch");
            }}
            className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Download className="size-3" />
          </button>
          <button
            type="button"
            aria-label="More options"
            onClick={(e) => {
              e.stopPropagation();
              data.onOpenMenu?.(id, e.clientX, e.clientY);
            }}
            className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <MoreHorizontal className="size-3" />
          </button>
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${sketch.viewWidth} ${sketch.viewHeight}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`nodrag nopan nowheel h-40 w-full touch-none rounded-lg border border-dashed border-sketch-ink/25 bg-canvas-bg ${
          data.canEdit ? "cursor-crosshair" : "cursor-default"
        }`}
      >
        {sketch.strokes.map((s, idx) => (
          <path
            key={idx}
            d={pointsToPath(s.points)}
            fill="none"
            stroke={s.color}
            strokeWidth={s.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {activeStroke && (
          <path
            d={pointsToPath(activeStroke.points)}
            fill="none"
            stroke={activeStroke.color}
            strokeWidth={activeStroke.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>

      {limitNotice && (
        <p className="px-1 text-[10px] text-status-progress-fg">{limitNotice}</p>
      )}
    </div>
  );
}
