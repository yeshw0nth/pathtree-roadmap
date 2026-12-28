"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { err, ok, type ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/lib/dal/auth";
import {
  buildTemplateCanvasData,
  getTemplateById,
} from "@/lib/roadmap-templates";
import {
  generateInviteToken,
  generateShortSlug,
  getDatabaseErrorMessage,
} from "@/lib/roadmap-utils";
import {
  acceptInviteSchema,
  cloneRoadmapSchema,
  createInviteLinkSchema,
  createRoadmapSchema,
  removeMemberSchema,
  softDeleteRoadmapSchema,
  toggleRoadmapPublicSchema,
  updateRoadmapMetaSchema,
  zodFieldErrors,
} from "@/lib/schemas/roadmap";
import {
  createRoadmapFromImportSchema,
  saveRoadmapCanvasSchema,
  type CanvasData,
} from "@/lib/schemas/canvas";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/supabase";

export type CreateRoadmapInput = z.input<typeof createRoadmapSchema>;
export type UpdateRoadmapMetaInput = z.input<typeof updateRoadmapMetaSchema>;
export type ToggleRoadmapPublicInput = z.input<typeof toggleRoadmapPublicSchema>;
export type SoftDeleteRoadmapInput = z.input<typeof softDeleteRoadmapSchema>;
export type CreateInviteLinkInput = z.input<typeof createInviteLinkSchema>;
export type AcceptInviteInput = z.input<typeof acceptInviteSchema>;
export type RemoveMemberInput = z.input<typeof removeMemberSchema>;
export type CloneRoadmapInput = z.input<typeof cloneRoadmapSchema>;
export type SaveRoadmapCanvasInput = z.input<typeof saveRoadmapCanvasSchema>;
export type CreateRoadmapFromImportInput = z.input<typeof createRoadmapFromImportSchema>;
export type SaveRoadmapCanvasResult =
  | { status: "ok"; updatedAt: string; lastEditedBy: string }
  | { status: "conflict"; updatedAt: string; lastEditedBy: string };

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const INVITE_MAX_USES = 25;

function logRoadmapError(
  event: string,
  userId: string,
  error: { code?: string; message?: string },
) {
  console.error(
    JSON.stringify({
      event,
      route: "actions/roadmaps",
      userId,
      code: error.code ?? "unknown",
    }),
  );
}

export async function createRoadmapAction(
  input: CreateRoadmapInput,
): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to create a roadmap.");
  }

  const parsed = createRoadmapSchema.safeParse(input);
  if (!parsed.success) {
    return err("Please check the roadmap details.", zodFieldErrors(parsed.error));
  }

  const template = getTemplateById(parsed.data.templateId);
  const supabase = await createClient();

  const initialCanvas = buildTemplateCanvasData(parsed.data.templateId);

  const { data: roadmap, error: roadmapError } = await supabase
    .from("roadmaps")
    .insert({
      owner_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      timeframe_type: parsed.data.timeframeType,
      target_date: parsed.data.targetDate,
      share_slug: generateShortSlug(10),
      canvas_data: initialCanvas as unknown as NonNullable<Json>,
      last_edited_by: user.id,
    })
    .select("id")
    .single();

  if (roadmapError || !roadmap) {
    logRoadmapError("roadmap_create_failed", user.id, roadmapError ?? {});
    return err(
      getDatabaseErrorMessage(roadmapError, "Could not create the roadmap."),
    );
  }

  if (template && template.nodes.length > 0) {
    try {
      const keyToNodeId = new Map<string, string>();
      const milestoneSeeds = template.nodes.filter((node) => !node.parentKey);
      const branchSeeds = template.nodes.filter((node) => Boolean(node.parentKey));

      if (milestoneSeeds.length > 0) {
        const { data: insertedMilestones, error: msError } = await supabase
          .from("roadmap_nodes")
          .insert(
            milestoneSeeds.map((node) => ({
              roadmap_id: roadmap.id,
              parent_id: null,
              node_kind: node.nodeKind,
              branch_side: node.branchSide,
              connector_style: node.connectorStyle,
              title: node.title,
              status: "pending",
              priority: node.priority,
              notes_md: node.notesMd,
              sort_order: node.sortOrder,
            })),
          )
          .select("id");

        if (msError || !insertedMilestones) {
          throw msError ?? new Error("Milestone seed failed");
        }

        milestoneSeeds.forEach((seed, index) => {
          const inserted = insertedMilestones[index];
          if (inserted) {
            keyToNodeId.set(seed.key, inserted.id);
          }
        });
      }

      if (branchSeeds.length > 0) {
        const branchPayload = branchSeeds
          .map((node) => {
            const parentId = node.parentKey ? keyToNodeId.get(node.parentKey) : null;
            if (!parentId) return null;
            return {
              seedKey: node.key,
              row: {
                roadmap_id: roadmap.id,
                parent_id: parentId,
                node_kind: node.nodeKind,
                branch_side: node.branchSide,
                connector_style: node.connectorStyle,
                title: node.title,
                status: "pending",
                priority: node.priority,
                notes_md: node.notesMd,
                sort_order: node.sortOrder,
              },
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null);

        if (branchPayload.length > 0) {
          const { data: insertedBranches, error: branchError } = await supabase
            .from("roadmap_nodes")
            .insert(branchPayload.map((item) => item.row))
            .select("id");

          if (branchError || !insertedBranches) {
            throw branchError ?? new Error("Branch seed failed");
          }

          branchPayload.forEach((item, index) => {
            const inserted = insertedBranches[index];
            if (inserted) {
              keyToNodeId.set(item.seedKey, inserted.id);
            }
          });
        }
      }

      const taskRows: {
        node_id: string;
        roadmap_id: string;
        title: string;
        is_completed: boolean;
        sort_order: number;
      }[] = [];
      const linkRows: {
        node_id: string;
        roadmap_id: string;
        title: string;
        url: string;
      }[] = [];

      for (const seed of template.nodes) {
        const nodeId = keyToNodeId.get(seed.key);
        if (!nodeId) continue;

        seed.tasks.forEach((taskTitle, index) => {
          taskRows.push({
            node_id: nodeId,
            roadmap_id: roadmap.id,
            title: taskTitle,
            is_completed: false,
            sort_order: index,
          });
        });

        for (const link of seed.links) {
          linkRows.push({
            node_id: nodeId,
            roadmap_id: roadmap.id,
            title: link.title,
            url: link.url,
          });
        }
      }

      if (taskRows.length > 0) {
        const { error: taskError } = await supabase
          .from("roadmap_node_tasks")
          .insert(taskRows);
        if (taskError) throw taskError;
      }

      if (linkRows.length > 0) {
        const { error: linkError } = await supabase
          .from("roadmap_node_links")
          .insert(linkRows);
        if (linkError) throw linkError;
      }
    } catch (seedError) {
      logRoadmapError(
        "roadmap_template_seed_failed",
        user.id,
        seedError as { code?: string; message?: string },
      );
      await supabase
        .from("roadmaps")
        .delete()
        .eq("id", roadmap.id)
        .eq("owner_id", user.id);
      return err("Could not initialize the selected template. Please try again.");
    }
  }

  revalidatePath("/dashboard");
  return ok({ id: roadmap.id });
}

export async function updateRoadmapMetaAction(
  input: UpdateRoadmapMetaInput,
): Promise<ActionResult<{ version: number }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to update this roadmap.");
  }

  const parsed = updateRoadmapMetaSchema.safeParse(input);
  if (!parsed.success) {
    return err("Please check your roadmap details.", zodFieldErrors(parsed.error));
  }

  const {
    roadmapId,
    title,
    description,
    timeframeType,
    targetDate,
    expectedVersion,
  } = parsed.data;
  const supabase = await createClient();

  const { data: updated, error } = await supabase
    .from("roadmaps")
    .update({
      title,
      description,
      timeframe_type: timeframeType,
      target_date: targetDate,
      version: expectedVersion + 1,
    })
    .eq("id", roadmapId)
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .eq("version", expectedVersion)
    .select("version, share_slug, is_public")
    .maybeSingle();

  if (error) {
    logRoadmapError("roadmap_update_failed", user.id, error);
    return err(
      getDatabaseErrorMessage(error, "Could not save roadmap changes."),
    );
  }

  if (!updated) {
    const { data: existing } = await supabase
      .from("roadmaps")
      .select("id, owner_id, version")
      .eq("id", roadmapId)
      .is("deleted_at", null)
      .maybeSingle();

    if (!existing) {
      return err("This roadmap could not be found.");
    }
    if (existing.owner_id !== user.id) {
      return err("Only the roadmap owner can edit its title or schedule.");
    }
    return err(
      "Someone else updated this roadmap. Reload latest changes before saving.",
    );
  }

  revalidatePath("/dashboard");
  revalidatePath(`/roadmaps/${roadmapId}`);
  if (updated.is_public) {
    revalidatePath(`/r/${updated.share_slug}`);
  }
  return ok({ version: updated.version });
}

export async function toggleRoadmapPublicAction(
  input: ToggleRoadmapPublicInput,
): Promise<ActionResult<{ isPublic: boolean; shareSlug: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to change visibility.");
  }

  const parsed = toggleRoadmapPublicSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid visibility request.", zodFieldErrors(parsed.error));
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("roadmaps")
    .update({ is_public: parsed.data.isPublic })
    .eq("id", parsed.data.roadmapId)
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .select("is_public, share_slug")
    .maybeSingle();

  if (error) {
    logRoadmapError("roadmap_toggle_public_failed", user.id, error);
    return err(
      getDatabaseErrorMessage(error, "Could not update sharing settings."),
    );
  }

  if (!data) {
    return err("Only the roadmap owner can change sharing visibility.");
  }

  revalidatePath("/dashboard");
  revalidatePath(`/roadmaps/${parsed.data.roadmapId}`);
  revalidatePath(`/r/${data.share_slug}`);
  return ok({ isPublic: data.is_public, shareSlug: data.share_slug });
}

export async function softDeleteRoadmapAction(
  input: SoftDeleteRoadmapInput,
): Promise<ActionResult<void>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to delete this roadmap.");
  }

  const parsed = softDeleteRoadmapSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid roadmap identifier.", zodFieldErrors(parsed.error));
  }

  const supabase = await createClient();
  // Do NOT chain .select() here because SELECT RLS hides rows with deleted_at IS NOT NULL.
  const { error, count } = await supabase
    .from("roadmaps")
    .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", parsed.data.roadmapId)
    .eq("owner_id", user.id)
    .is("deleted_at", null);

  if (error) {
    logRoadmapError("roadmap_delete_failed", user.id, error);
    return err(getDatabaseErrorMessage(error, "Could not delete the roadmap."));
  }

  if (!count) {
    return err("Roadmap not found or you do not have permission to delete it.");
  }

  revalidatePath("/dashboard");
  revalidatePath(`/roadmaps/${parsed.data.roadmapId}`);
  return ok(undefined);
}

export async function createInviteLinkAction(
  input: CreateInviteLinkInput,
): Promise<ActionResult<{ token: string; expiresAt: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to create invite links.");
  }

  const parsed = createInviteLinkSchema.safeParse(input);
  if (!parsed.success) {
    return err("Please choose a valid collaborator role.", zodFieldErrors(parsed.error));
  }

  const supabase = await createClient();
  const { data: owned } = await supabase
    .from("roadmaps")
    .select("id")
    .eq("id", parsed.data.roadmapId)
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!owned) {
    return err("Only the roadmap owner can generate invite links.");
  }

  const token = generateInviteToken(24);
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();

  const { error } = await supabase.from("roadmap_invites").insert({
    roadmap_id: parsed.data.roadmapId,
    created_by: user.id,
    token,
    role: parsed.data.role,
    expires_at: expiresAt,
    max_uses: INVITE_MAX_USES,
  });

  if (error) {
    logRoadmapError("roadmap_invite_create_failed", user.id, error);
    return err(
      getDatabaseErrorMessage(error, "Could not generate an invite link."),
    );
  }

  revalidatePath(`/roadmaps/${parsed.data.roadmapId}`);
  return ok({ token, expiresAt });
}

export async function acceptInviteAction(
  input: AcceptInviteInput,
): Promise<ActionResult<{ roadmapId: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to accept this invite.");
  }

  const parsed = acceptInviteSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid invite link.", zodFieldErrors(parsed.error));
  }

  const supabase = await createClient();
  const { data: roadmapId, error } = await supabase.rpc(
    "accept_roadmap_invite",
    {
      p_token: parsed.data.token,
    },
  );

  if (error || !roadmapId) {
    logRoadmapError("roadmap_invite_accept_failed", user.id, error ?? {});
    return err(
      getDatabaseErrorMessage(error, "Could not accept this invite link."),
    );
  }

  revalidatePath("/dashboard");
  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok({ roadmapId });
}

export async function removeMemberAction(
  input: RemoveMemberInput,
): Promise<ActionResult<void>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to manage collaborators.");
  }

  const parsed = removeMemberSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid collaborator request.", zodFieldErrors(parsed.error));
  }

  const { roadmapId, memberUserId } = parsed.data;
  const supabase = await createClient();

  const { error, count } = await supabase
    .from("roadmap_members")
    .delete({ count: "exact" })
    .eq("roadmap_id", roadmapId)
    .eq("user_id", memberUserId);

  if (error) {
    logRoadmapError("roadmap_member_remove_failed", user.id, error);
    return err(
      getDatabaseErrorMessage(error, "Could not remove this collaborator."),
    );
  }

  if (!count) {
    return err("Collaborator not found or you do not have permission.");
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  revalidatePath("/dashboard");
  return ok(undefined);
}

export async function cloneRoadmapAction(
  input: CloneRoadmapInput,
): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to clone this roadmap.");
  }

  const parsed = cloneRoadmapSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid roadmap share link.", zodFieldErrors(parsed.error));
  }

  const supabase = await createClient();
  const { data: newRoadmapId, error } = await supabase.rpc(
    "clone_public_roadmap",
    {
      p_share_slug: parsed.data.shareSlug,
    },
  );

  if (error || !newRoadmapId) {
    logRoadmapError("roadmap_clone_failed", user.id, error ?? {});
    return err(
      getDatabaseErrorMessage(error, "Could not clone this roadmap."),
    );
  }

  revalidatePath("/dashboard");
  return ok({ id: newRoadmapId });
}

/**
 * Single-query local-first canvas save via `save_roadmap_canvas` RPC.
 * Intentionally skips `revalidatePath` so rapid drags/edits never block the UI,
 * and avoids self-collision conflicts when the same user saves rapidly.
 */
export async function saveRoadmapCanvasAction(
  input: SaveRoadmapCanvasInput,
): Promise<ActionResult<SaveRoadmapCanvasResult>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to save your roadmap.");
  }

  const parsed = saveRoadmapCanvasSchema.safeParse(input);
  if (!parsed.success) {
    return err(
      "Could not validate canvas changes.",
      zodFieldErrors(parsed.error),
    );
  }

  const supabase = await createClient();
  const payload: CanvasData = parsed.data.canvasData;

  const { data, error } = await supabase.rpc("save_roadmap_canvas", {
    p_roadmap_id: parsed.data.roadmapId,
    p_canvas_data: payload as unknown as Json,
    p_expected_updated_at: parsed.data.expectedUpdatedAt ?? undefined,
  });

  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    logRoadmapError("roadmap_canvas_save_failed", user.id, error ?? {});
    return err(
      getDatabaseErrorMessage(error, "Could not save canvas changes."),
    );
  }

  const record = data as {
    status?: string;
    updated_at?: string;
    last_edited_by?: string;
  };

  if (record.status === "conflict" && record.updated_at && record.last_edited_by) {
    return ok({
      status: "conflict",
      updatedAt: record.updated_at,
      lastEditedBy: record.last_edited_by,
    });
  }

  return ok({
    status: "ok",
    updatedAt: record.updated_at ?? new Date().toISOString(),
    lastEditedBy: record.last_edited_by ?? user.id,
  });
}

/**
 * Creates a brand-new roadmap seeded directly from a validated `pathtree/v1`
 * import payload in a single Postgres INSERT.
 */
export async function createRoadmapFromImportAction(
  input: CreateRoadmapFromImportInput,
): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to import a roadmap into your workspace.");
  }

  const parsed = createRoadmapFromImportSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message;
    return err(
      first || "Could not validate the imported roadmap. Please check the file.",
      zodFieldErrors(parsed.error),
    );
  }

  const supabase = await createClient();
  const { data: roadmap, error } = await supabase
    .from("roadmaps")
    .insert({
      owner_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      timeframe_type: parsed.data.timeframeType,
      target_date: parsed.data.targetDate,
      share_slug: generateShortSlug(10),
      canvas_data: parsed.data.canvasData as unknown as NonNullable<Json>,
      last_edited_by: user.id,
    })
    .select("id")
    .single();

  if (error || !roadmap) {
    logRoadmapError("roadmap_import_create_failed", user.id, error ?? {});
    return err(
      getDatabaseErrorMessage(
        error,
        "Could not create a roadmap from this import. Try a smaller backup.",
      ),
    );
  }

  revalidatePath("/dashboard");
  return ok({ id: roadmap.id });
}
