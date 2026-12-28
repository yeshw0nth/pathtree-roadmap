"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  getPublicRoadmapSyncSnapshotAction,
  getRoadmapSyncSnapshotAction,
} from "@/lib/actions/sync";
import {
  getCursorColorSlot,
  getShortDisplayName,
  mergeRemoteCanvas,
  REMOTE_CURSOR_TTL_MS,
  shouldIgnoreBroadcastPing,
} from "@/lib/canvas-sync";
import type { CanvasData } from "@/lib/schemas/canvas";
import { createClient } from "@/lib/supabase/client";

export interface PresenceMember {
  userId: string;
  displayName: string;
  colorSlot: number;
  isEditing: boolean;
}

export interface RemoteCursor {
  userId: string;
  displayName: string;
  colorSlot: number;
  x: number;
  y: number;
  updatedAt: number;
}

interface UseRoadmapRealtimeOptions {
  roadmapId: string;
  shareSlug: string;
  isPublicView: boolean;
  initialUpdatedAt: string;
  initialCanvas: CanvasData;
  currentUserId?: string | null;
  currentUserEmail?: string | null;
  activeNodeId: string | null;
  isLocalDirty: boolean;
  getLocalCanvas: () => CanvasData;
  onApplyRemoteCanvas: (next: CanvasData, updatedAt: string) => void;
}

function subscribeCursorMedia(onChange: () => void) {
  const coarse = window.matchMedia("(pointer: coarse)");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  coarse.addEventListener("change", onChange);
  reduced.addEventListener("change", onChange);
  return () => {
    coarse.removeEventListener("change", onChange);
    reduced.removeEventListener("change", onChange);
  };
}

function getCursorsSupportedSnapshot(): boolean {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return !coarse && !reduced;
}

export function useRoadmapRealtime(opts: UseRoadmapRealtimeOptions) {
  const {
    roadmapId, shareSlug, isPublicView, initialUpdatedAt, initialCanvas,
    currentUserId, currentUserEmail, activeNodeId, isLocalDirty,
    getLocalCanvas, onApplyRemoteCanvas,
  } = opts;

  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastUpdatedAtRef = useRef<string>(initialUpdatedAt);
  const baselineCanvasRef = useRef<CanvasData>(initialCanvas);
  const lastCursorSentRef = useRef<{ t: number; x: number; y: number }>({ t: 0, x: -9999, y: -9999 });
  const activeNodeRef = useRef<string | null>(activeNodeId);
  const dirtyRef = useRef<boolean>(isLocalDirty);
  const cursorsEnabledRef = useRef(true);

  const cursorsSupported = useSyncExternalStore(
    subscribeCursorMedia,
    getCursorsSupportedSnapshot,
    () => false,
  );
  const [members, setMembers] = useState<PresenceMember[]>([]);
  const [cursors, setCursors] = useState<RemoteCursor[]>([]);
  const [cursorsEnabled, setCursorsEnabled] = useState(true);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [pendingRemote, setPendingRemote] = useState<{
    senderName: string; canvas: CanvasData; updatedAt: string;
  } | null>(null);

  const isAuthenticated = Boolean(currentUserId) && !isPublicView;
  const selfName = getShortDisplayName(currentUserEmail);

  useEffect(() => { activeNodeRef.current = activeNodeId; }, [activeNodeId]);
  useEffect(() => { dirtyRef.current = isLocalDirty; }, [isLocalDirty]);
  useEffect(() => { cursorsEnabledRef.current = cursorsEnabled && cursorsSupported; }, [cursorsEnabled, cursorsSupported]);

  const fetchAndMerge = useCallback(
    async (senderName = "Teammate") => {
      const res = isPublicView
        ? await getPublicRoadmapSyncSnapshotAction({ shareSlug })
        : await getRoadmapSyncSnapshotAction({ roadmapId });
      if (!res.ok || res.data.updatedAt <= lastUpdatedAtRef.current) return;

      const mergeResult = mergeRemoteCanvas(getLocalCanvas(), res.data.canvasData, {
        isLocalDirty: dirtyRef.current,
        activeNodeId: activeNodeRef.current,
        baseline: baselineCanvasRef.current,
      });

      if (mergeResult.mode === "conflict") {
        setPendingRemote({ senderName, canvas: res.data.canvasData, updatedAt: res.data.updatedAt });
        return;
      }

      lastUpdatedAtRef.current = res.data.updatedAt;
      baselineCanvasRef.current = res.data.canvasData;
      setPendingRemote(null);
      onApplyRemoteCanvas(mergeResult.merged, res.data.updatedAt);
      if (mergeResult.changedCount > 0) {
        const notice = `Synced from ${senderName} ✓`;
        setSyncNotice(notice);
        window.setTimeout(() => setSyncNotice((cur) => (cur === notice ? null : cur)), 2600);
      }
    },
    [isPublicView, shareSlug, roadmapId, getLocalCanvas, onApplyRemoteCanvas],
  );

  useEffect(() => {
    let mounted = true;
    let supabase: ReturnType<typeof createClient> | null = null;
    let channel: RealtimeChannel | null = null;

    try {
      supabase = createClient();
      channel = supabase.channel(`roadmap:${roadmapId}`, {
        config: { presence: { key: currentUserId ?? `pub-${Math.random().toString(36).slice(2, 8)}` } },
      });
      channelRef.current = channel;

      channel.on("broadcast", { event: "canvas_updated" }, (msg) => {
        if (!mounted) return;
        const p = (msg.payload ?? {}) as { updatedAt?: string; editedBy?: string; senderName?: string };
        if (shouldIgnoreBroadcastPing({ editedBy: p.editedBy, currentUserId, updatedAt: p.updatedAt, lastKnownUpdatedAt: lastUpdatedAtRef.current })) return;
        void fetchAndMerge(p.senderName || "Teammate");
      });

      if (!isPublicView) {
        channel.on("broadcast", { event: "cursor" }, (msg) => {
          if (!mounted || !cursorsEnabledRef.current) return;
          const p = (msg.payload ?? {}) as { userId?: string; displayName?: string; colorSlot?: number; x?: number; y?: number };
          if (!p.userId || p.userId === currentUserId || typeof p.x !== "number" || typeof p.y !== "number") return;
          const now = Date.now();
          setCursors((prev) => [
            ...prev.filter((c) => c.userId !== p.userId),
            { userId: p.userId!, displayName: p.displayName || "Teammate", colorSlot: p.colorSlot ?? getCursorColorSlot(p.userId!), x: p.x!, y: p.y!, updatedAt: now },
          ]);
        });

        channel.on("presence", { event: "sync" }, () => {
          if (!mounted || !channel) return;
          const list: PresenceMember[] = [];
          const seen = new Set<string>();
          for (const entries of Object.values(channel.presenceState<PresenceMember>())) {
            const first = entries[0];
            if (first?.userId && !seen.has(first.userId)) { seen.add(first.userId); list.push(first); }
          }
          setMembers(list);
        });
      }

      channel.subscribe((status) => {
        if (status === "SUBSCRIBED" && isAuthenticated && currentUserId && channel) {
          void channel.track({ userId: currentUserId, displayName: selfName, colorSlot: getCursorColorSlot(currentUserId), isEditing: Boolean(activeNodeRef.current) });
        }
      });
    } catch (err) {
      // Never crash the roadmap editor if Realtime env/socket is unavailable.
      console.warn("[realtime] unavailable, continuing in local autosave mode:", err instanceof Error ? err.message : "unknown");
      channelRef.current = null;
    }

    const onVisibility = () => { if (document.visibilityState === "visible") void fetchAndMerge("Teammate"); };
    document.addEventListener("visibilitychange", onVisibility);
    const pruneTimer = window.setInterval(() => {
      const cutoff = Date.now() - REMOTE_CURSOR_TTL_MS;
      setCursors((prev) => prev.filter((c) => c.updatedAt >= cutoff));
    }, 1500);

    return () => {
      mounted = false;
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(pruneTimer);
      try {
        if (supabase && channel) {
          void supabase.removeChannel(channel);
        }
      } catch {
        // Ignore cleanup errors on already-closed sockets.
      }
      channelRef.current = null;
    };
  }, [roadmapId, isPublicView, isAuthenticated, currentUserId, selfName, fetchAndMerge]);

  useEffect(() => {
    if (!isAuthenticated || !currentUserId || !channelRef.current) return;
    void channelRef.current.track({ userId: currentUserId, displayName: selfName, colorSlot: getCursorColorSlot(currentUserId), isEditing: Boolean(activeNodeId) });
  }, [isAuthenticated, currentUserId, selfName, activeNodeId]);

  const broadcastCanvasSaved = useCallback((updatedAt: string, snapshot: CanvasData) => {
    lastUpdatedAtRef.current = updatedAt;
    baselineCanvasRef.current = snapshot;
    if (!channelRef.current || !currentUserId) return;
    void channelRef.current.send({ type: "broadcast", event: "canvas_updated", payload: { updatedAt, editedBy: currentUserId, senderName: selfName } });
  }, [currentUserId, selfName]);

  const sendCursorPosition = useCallback((x: number, y: number) => {
    if (!isAuthenticated || !currentUserId || !cursorsEnabledRef.current || !channelRef.current) return;
    const now = Date.now();
    const prev = lastCursorSentRef.current;
    if (now - prev.t < 60 || Math.hypot(x - prev.x, y - prev.y) < 3) return;
    lastCursorSentRef.current = { t: now, x, y };
    void channelRef.current.send({
      type: "broadcast",
      event: "cursor",
      payload: { userId: currentUserId, displayName: selfName, colorSlot: getCursorColorSlot(currentUserId), x: Math.round(x), y: Math.round(y) },
    });
  }, [isAuthenticated, currentUserId, selfName]);

  const applyPendingRemote = useCallback(() => {
    if (!pendingRemote) return;
    lastUpdatedAtRef.current = pendingRemote.updatedAt;
    baselineCanvasRef.current = pendingRemote.canvas;
    onApplyRemoteCanvas(pendingRemote.canvas, pendingRemote.updatedAt);
    setPendingRemote(null);
  }, [pendingRemote, onApplyRemoteCanvas]);

  return {
    members,
    cursors: cursorsEnabled && cursorsSupported ? cursors : [],
    cursorsEnabled,
    cursorsSupported,
    setCursorsEnabled,
    syncNotice,
    pendingRemote,
    applyPendingRemote,
    dismissPendingRemote: () => setPendingRemote(null),
    broadcastCanvasSaved,
    sendCursorPosition,
  };
}
