"use client";

import { useViewport } from "@xyflow/react";
import { getCursorColorToken } from "@/lib/canvas-sync";
import type { RemoteCursor } from "@/hooks/useRoadmapRealtime";

interface RemoteCursorsOverlayProps {
  cursors: RemoteCursor[];
}

export function RemoteCursorsOverlay({ cursors }: RemoteCursorsOverlayProps) {
  const { x: vpX, y: vpY, zoom } = useViewport();

  if (cursors.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-15 overflow-hidden">
      {cursors.map((cursor) => {
        const screenX = cursor.x * zoom + vpX;
        const screenY = cursor.y * zoom + vpY;
        const color = getCursorColorToken(cursor.colorSlot);

        return (
          <div
            key={cursor.userId}
            style={{
              transform: `translate3d(${screenX}px, ${screenY}px, 0)`,
              transition: "transform 80ms linear",
            }}
            className="absolute top-0 left-0 flex flex-col items-start"
          >
            <svg
              width="18"
              height="20"
              viewBox="0 0 18 20"
              fill="none"
              aria-hidden="true"
              className="drop-shadow-xs"
            >
              <path
                d="M2 2 L15 9 L9 11 L7 17 Z"
                fill={color.fillCssVar}
                stroke="var(--ll-ink)"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className={`-mt-0.5 ml-3 rounded-full border border-sketch-ink/35 px-2 py-0.5 font-hand text-[11px] font-bold shadow-xs ${color.bgClass} ${color.textClass}`}
            >
              {cursor.displayName}
            </span>
          </div>
        );
      })}
    </div>
  );
}
