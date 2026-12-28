"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveRoadmapCanvasAction } from "@/lib/actions/roadmaps";
import type { CanvasData } from "@/lib/schemas/canvas";
import type { SaveStatus } from "@/components/canvas/CanvasToolbar";

interface UseCanvasAutosaveOptions {
  roadmapId: string;
  initialUpdatedAt: string;
  canEdit: boolean;
  debounceMs?: number;
  onSaved?: (updatedAt: string, snapshot: CanvasData) => void;
}

export function useCanvasAutosave({
  roadmapId,
  initialUpdatedAt,
  canEdit,
  debounceMs = 700,
  onSaved,
}: UseCanvasAutosaveOptions) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const lastUpdatedAtRef = useRef<string | null>(initialUpdatedAt);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);
  const onSavedRef = useRef(onSaved);

  useEffect(() => {
    onSavedRef.current = onSaved;
  }, [onSaved]);

  const markSynced = useCallback((updatedAt: string) => {
    lastUpdatedAtRef.current = updatedAt;
  }, []);

  const persistNow = useCallback(
    async (snapshot: CanvasData) => {
      if (!canEdit) return;
      setSaveStatus("saving");
      setErrorMsg(null);

      const res = await saveRoadmapCanvasAction({
        roadmapId,
        canvasData: snapshot,
        expectedUpdatedAt: lastUpdatedAtRef.current,
      });

      if (!res.ok) {
        setSaveStatus("error");
        setErrorMsg(res.error);
        return;
      }

      if (res.data.status === "conflict") {
        setSaveStatus("conflict");
        setErrorMsg(
          "A teammate saved newer changes. Apply their update or reload.",
        );
        return;
      }

      lastUpdatedAtRef.current = res.data.updatedAt;
      dirtyRef.current = false;
      setIsDirty(false);
      setSaveStatus("saved");
      onSavedRef.current?.(res.data.updatedAt, snapshot);
    },
    [canEdit, roadmapId],
  );

  const scheduleSave = useCallback(
    (snapshot: CanvasData) => {
      if (!canEdit) return;
      dirtyRef.current = true;
      setIsDirty(true);
      setSaveStatus("unsaved");
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void persistNow(snapshot);
      }, debounceMs);
    },
    [canEdit, debounceMs, persistNow],
  );

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (dirtyRef.current) e.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  return { saveStatus, errorMsg, isDirty, scheduleSave, markSynced };
}
