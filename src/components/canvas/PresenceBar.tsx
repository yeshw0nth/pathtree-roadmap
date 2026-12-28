"use client";

import { useEffect, useRef, useState } from "react";
import { Check, MousePointer2, RefreshCw } from "lucide-react";
import { getCursorColorToken, getInitials } from "@/lib/canvas-sync";
import type { PresenceMember } from "@/hooks/useRoadmapRealtime";

interface PresenceBarProps {
  members: PresenceMember[];
  showPresenceControls: boolean;
  cursorsSupported: boolean;
  cursorsEnabled: boolean;
  onToggleCursors: () => void;
  syncNotice: string | null;
  pendingRemote: { senderName: string } | null;
  onApplyPending: () => void;
  onDismissPending: () => void;
}

export function PresenceBar({
  members,
  showPresenceControls,
  cursorsSupported,
  cursorsEnabled,
  onToggleCursors,
  syncNotice,
  pendingRemote,
  onApplyPending,
  onDismissPending,
}: PresenceBarProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setPopoverOpen(false);
    }
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [popoverOpen]);

  if (!showPresenceControls && !syncNotice && !pendingRemote) return null;

  return (
    <div ref={containerRef} className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1.5">
      {popoverOpen && members.length > 0 && (
        <div className="pointer-events-auto flex w-52 max-w-[calc(100vw-2rem)] flex-col gap-1 rounded-xl border border-sketch-ink/30 bg-card/95 p-2 text-xs backdrop-blur-xs sketch-wobble sketch-shadow">
          <p className="font-hand text-xs font-bold text-muted-foreground">Active Now</p>
          {members.map((m) => {
            const color = getCursorColorToken(m.colorSlot);
            return (
              <div key={m.userId} className="flex items-center gap-2 py-0.5">
                <span className={`flex size-5 items-center justify-center rounded-full text-[9px] font-bold ring-1 ${color.bgClass} ${color.textClass} ${color.ringClass}`}>
                  {getInitials(m.displayName)}
                </span>
                <span className="min-w-0 flex-1 truncate text-foreground">{m.displayName}</span>
                {m.isEditing && (
                  <span className="rounded bg-status-progress px-1 py-0.5 text-[9px] font-medium text-status-progress-fg">
                    editing
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
        {syncNotice && (
          <span className="inline-flex items-center gap-1 rounded-full border border-status-done-border bg-status-done px-2.5 py-1 text-[11px] font-medium text-status-done-fg sketch-shadow-sm">
            <Check className="size-3" />
            {syncNotice}
          </span>
        )}

        {pendingRemote && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-status-progress-border bg-status-progress px-2.5 py-1 text-[11px] text-status-progress-fg sketch-shadow-sm">
            <span>Updates from {pendingRemote.senderName}</span>
            <button
              type="button"
              onClick={onApplyPending}
              className="inline-flex items-center gap-0.5 rounded-full bg-card px-2 py-0.5 font-semibold text-foreground hover:bg-muted"
            >
              <RefreshCw className="size-2.5" />
              Apply
            </button>
            <button
              type="button"
              onClick={onDismissPending}
              aria-label="Dismiss update notice"
              className="px-1 opacity-70 hover:opacity-100"
            >
              ×
            </button>
          </div>
        )}

        {showPresenceControls && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/95 px-2 py-1 backdrop-blur-xs sketch-shadow-sm">
            <button
              type="button"
              onClick={() => setPopoverOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-full pr-1 text-[11px] text-muted-foreground hover:text-foreground"
              aria-label="Toggle online collaborators list"
            >
              <span className="flex -space-x-1.5">
                {members.slice(0, 4).map((m) => {
                  const color = getCursorColorToken(m.colorSlot);
                  return (
                    <span
                      key={m.userId}
                      title={m.displayName}
                      className={`flex size-5 items-center justify-center rounded-full text-[9px] font-bold ring-2 ring-card ${color.bgClass} ${color.textClass}`}
                    >
                      {getInitials(m.displayName)}
                    </span>
                  );
                })}
              </span>
              <span className="tabular-nums">{members.length || 1} online</span>
            </button>

            {cursorsSupported && (
              <button
                type="button"
                onClick={onToggleCursors}
                title={cursorsEnabled ? "Hide live teammate cursors" : "Show live teammate cursors"}
                aria-label={cursorsEnabled ? "Hide teammate cursors" : "Show teammate cursors"}
                className={`inline-flex size-6 items-center justify-center rounded-full transition-colors ${
                  cursorsEnabled
                    ? "bg-primary/15 text-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                <MousePointer2 className="size-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
