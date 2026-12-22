"use client";

import { useEffect, useRef } from "react";
import rough from "roughjs";
import { hashStringToSeed } from "@/lib/canvas-utils";

interface SketchRoughSvgProps {
  id: string;
  strokeVar?: string;
  strokeWidth?: number;
  roughness?: number;
}

/**
 * Looseleaf-inspired decoupled `data-ink` SVG border layer.
 * Uses a deterministic seed derived from `id` so strokes stay rock-solid
 * during drag, pan, zoom, and React re-renders.
 */
export function SketchRoughSvg({
  id,
  strokeVar = "var(--sketch-ink)",
  strokeWidth = 1.75,
  roughness = 1.05,
}: SketchRoughSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const draw = () => {
      const rect = svg.getBoundingClientRect();
      const width = Math.max(0, Math.round(rect.width));
      const height = Math.max(0, Math.round(rect.height));
      if (width < 4 || height < 4) return;

      while (svg.firstChild) {
        svg.removeChild(svg.firstChild);
      }

      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      const rc = rough.svg(svg);
      const node = rc.rectangle(2, 2, width - 4, height - 4, {
        seed: hashStringToSeed(id),
        stroke: strokeVar,
        strokeWidth,
        roughness,
        bowing: 1.1,
        fill: "none",
      });
      svg.appendChild(node);
    };

    draw();

    const observer = new ResizeObserver(draw);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [id, strokeVar, strokeWidth, roughness]);

  return (
    <svg
      ref={svgRef}
      data-ink="border"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    />
  );
}
