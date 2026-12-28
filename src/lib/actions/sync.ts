"use server";

import { z } from "zod";
import { err, ok, type ActionResult } from "@/lib/action-result";
import { sanitizeCanvasData } from "@/lib/canvas-utils";
import { getCurrentUser } from "@/lib/dal/auth";
import type { CanvasData } from "@/lib/schemas/canvas";
import { createClient } from "@/lib/supabase/server";

const syncRoadmapSchema = z.object({
  roadmapId: z.string().trim().uuid({ error: "Invalid roadmap identifier." }),
});

const syncPublicSchema = z.object({
  shareSlug: z.string().trim().min(4).max(64),
});

export interface RoadmapSyncSnapshot {
  canvasData: CanvasData;
  updatedAt: string;
  lastEditedBy: string | null;
}

export interface PublicSyncSnapshot {
  canvasData: CanvasData;
  updatedAt: string;
}

/**
 * Authorized read-only snapshot reader for authenticated Realtime sync.
 * Enforces RLS (`roadmaps_select`) so strangers cannot read private roadmaps.
 */
export async function getRoadmapSyncSnapshotAction(input: {
  roadmapId: string;
}): Promise<ActionResult<RoadmapSyncSnapshot>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to sync this roadmap.");
  }

  const parsed = syncRoadmapSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid roadmap identifier.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("roadmaps")
    .select("canvas_data, updated_at, last_edited_by")
    .eq("id", parsed.data.roadmapId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data) {
    return err("Could not fetch latest roadmap updates.");
  }

  return ok({
    canvasData: sanitizeCanvasData(data.canvas_data),
    updatedAt: data.updated_at,
    lastEditedBy: data.last_edited_by,
  });
}

/**
 * Read-only snapshot reader for public `/r/[shareSlug]` live watch mode.
 * Explicitly verifies `is_public = true AND deleted_at IS NULL` and omits PII.
 */
export async function getPublicRoadmapSyncSnapshotAction(input: {
  shareSlug: string;
}): Promise<ActionResult<PublicSyncSnapshot>> {
  const parsed = syncPublicSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid share link.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("roadmaps")
    .select("canvas_data, updated_at")
    .eq("share_slug", parsed.data.shareSlug)
    .eq("is_public", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data) {
    return err("This public roadmap is no longer available.");
  }

  return ok({
    canvasData: sanitizeCanvasData(data.canvas_data),
    updatedAt: data.updated_at,
  });
}
