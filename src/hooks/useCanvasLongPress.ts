"use client";

import { useRef } from "react";

/**
 * Fires `onLongPress` after ~500ms stationary single-finger touch on the React Flow pane.
 * Cancelled cleanly on touch move (>10px), pinch, or touch end.
 */
export function useCanvasLongPress(
  onLongPress: (clientX: number, clientY: number) => void,
  delayMs = 500,
) {
  const timerRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);

  const clear = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    originRef.current = null;
  };

  return {
    onTouchStart: (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length !== 1) return clear();
      const touch = e.touches[0];
      if (!(touch.target as HTMLElement).classList.contains("react-flow__pane")) return;
      originRef.current = { x: touch.clientX, y: touch.clientY };
      timerRef.current = window.setTimeout(() => {
        onLongPress(touch.clientX, touch.clientY);
      }, delayMs);
    },
    onTouchMove: (e: React.TouchEvent<HTMLDivElement>) => {
      const origin = originRef.current;
      if (!origin || e.touches.length !== 1) return clear();
      if (Math.hypot(e.touches[0].clientX - origin.x, e.touches[0].clientY - origin.y) > 10) {
        clear();
      }
    },
    onTouchEnd: clear,
    onTouchCancel: clear,
  };
}
