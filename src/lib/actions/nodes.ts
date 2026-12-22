"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { err, ok, type ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/lib/dal/auth";
import { getDatabaseErrorMessage } from "@/lib/roadmap-utils";
import {
  addLinkSchema,
  addTaskSchema,
  createNodeSchema,
  deleteLinkSchema,
  deleteNodeSchema,
  deleteTaskSchema,
  quickToggleNodeStatusSchema,
  reorderNodeSchema,
  toggleTaskSchema,
  updateNodeSchema,
  zodFieldErrors,
} from "@/lib/schemas/roadmap";
import { createClient } from "@/lib/supabase/server";

export type CreateNodeInput = z.input<typeof createNodeSchema>;
export type UpdateNodeInput = z.input<typeof updateNodeSchema>;
export type QuickToggleNodeStatusInput = z.input<
  typeof quickToggleNodeStatusSchema
>;
export type ReorderNodeInput = z.input<typeof reorderNodeSchema>;
export type DeleteNodeInput = z.input<typeof deleteNodeSchema>;
export type AddTaskInput = z.input<typeof addTaskSchema>;
export type ToggleTaskInput = z.input<typeof toggleTaskSchema>;
export type DeleteTaskInput = z.input<typeof deleteTaskSchema>;
export type AddLinkInput = z.input<typeof addLinkSchema>;
export type DeleteLinkInput = z.input<typeof deleteLinkSchema>;

const OPTIMISTIC_CONFLICT_MSG =
  "Someone else updated this node. Reload latest changes before saving.";

function logNodeError(
  event: string,
  userId: string,
  error: { code?: string; message?: string },
) {
  console.error(
    JSON.stringify({
      event,
      route: "actions/nodes",
      userId,
      code: error.code ?? "unknown",
    }),
  );
}

export async function createNodeAction(
  input: CreateNodeInput,
): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to add nodes.");
  }

  const parsed = createNodeSchema.safeParse(input);
  if (!parsed.success) {
    return err("Please check the node details.", zodFieldErrors(parsed.error));
  }

  const {
    roadmapId,
    parentId,
    nodeKind,
    branchSide,
    connectorStyle,
    title,
    priority,
    dueDate,
  } = parsed.data;

  const supabase = await createClient();

  const siblingQuery = supabase
    .from("roadmap_nodes")
    .select("sort_order")
    .eq("roadmap_id", roadmapId)
    .order("sort_order", { ascending: false })
    .limit(1);

  const { data: latestSibling } =
    parentId === null
      ? await siblingQuery.is("parent_id", null)
      : await siblingQuery
          .eq("parent_id", parentId)
          .eq("branch_side", branchSide);

  const nextSortOrder =
    latestSibling && latestSibling.length > 0
      ? latestSibling[0].sort_order + 1
      : 0;

  const normalizedSide = parentId === null ? "center" : branchSide;
  const normalizedKind = parentId === null ? "milestone" : nodeKind;

  const { data: node, error } = await supabase
    .from("roadmap_nodes")
    .insert({
      roadmap_id: roadmapId,
      parent_id: parentId,
      node_kind: normalizedKind,
      branch_side: normalizedSide,
      connector_style: connectorStyle,
      title,
      priority,
      due_date: dueDate,
      sort_order: nextSortOrder,
    })
    .select("id")
    .single();

  if (error || !node) {
    logNodeError("node_create_failed", user.id, error ?? {});
    return err(getDatabaseErrorMessage(error, "Could not add this node."));
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok({ id: node.id });
}

export async function updateNodeAction(
  input: UpdateNodeInput,
): Promise<ActionResult<{ version: number }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to edit nodes.");
  }

  const parsed = updateNodeSchema.safeParse(input);
  if (!parsed.success) {
    return err("Please check your node edits.", zodFieldErrors(parsed.error));
  }

  const {
    nodeId,
    roadmapId,
    title,
    status,
    priority,
    dueDate,
    connectorStyle,
    branchSide,
    notesMd,
    expectedVersion,
  } = parsed.data;

  const supabase = await createClient();

  const { data: updated, error } = await supabase
    .from("roadmap_nodes")
    .update({
      title,
      status,
      priority,
      due_date: dueDate,
      connector_style: connectorStyle,
      branch_side: branchSide,
      notes_md: notesMd,
      version: expectedVersion + 1,
    })
    .eq("id", nodeId)
    .eq("roadmap_id", roadmapId)
    .eq("version", expectedVersion)
    .select("version")
    .maybeSingle();

  if (error) {
    logNodeError("node_update_failed", user.id, error);
    return err(getDatabaseErrorMessage(error, "Could not save node changes."));
  }

  if (!updated) {
    const { data: existing } = await supabase
      .from("roadmap_nodes")
      .select("id, version")
      .eq("id", nodeId)
      .eq("roadmap_id", roadmapId)
      .maybeSingle();

    if (!existing) {
      return err("This node could not be found or you do not have edit access.");
    }
    if (existing.version !== expectedVersion) {
      return err(OPTIMISTIC_CONFLICT_MSG);
    }
    return err("You do not have permission to edit this node.");
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok({ version: updated.version });
}

export async function quickToggleNodeStatusAction(
  input: QuickToggleNodeStatusInput,
): Promise<ActionResult<{ version: number }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to update progress.");
  }

  const parsed = quickToggleNodeStatusSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid status update.", zodFieldErrors(parsed.error));
  }

  const { nodeId, roadmapId, status, expectedVersion } = parsed.data;
  const supabase = await createClient();

  const { data: updated, error } = await supabase
    .from("roadmap_nodes")
    .update({
      status,
      version: expectedVersion + 1,
    })
    .eq("id", nodeId)
    .eq("roadmap_id", roadmapId)
    .eq("version", expectedVersion)
    .select("version")
    .maybeSingle();

  if (error) {
    logNodeError("node_status_toggle_failed", user.id, error);
    return err(getDatabaseErrorMessage(error, "Could not update node status."));
  }

  if (!updated) {
    const { data: existing } = await supabase
      .from("roadmap_nodes")
      .select("id, version")
      .eq("id", nodeId)
      .eq("roadmap_id", roadmapId)
      .maybeSingle();

    if (!existing) {
      return err("This node could not be found or you do not have edit access.");
    }
    if (existing.version !== expectedVersion) {
      return err(OPTIMISTIC_CONFLICT_MSG);
    }
    return err("You do not have permission to update this node.");
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok({ version: updated.version });
}

export async function reorderNodeAction(
  input: ReorderNodeInput,
): Promise<ActionResult<void>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to reorder nodes.");
  }

  const parsed = reorderNodeSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid reorder request.", zodFieldErrors(parsed.error));
  }

  const { nodeId, roadmapId, direction } = parsed.data;
  const supabase = await createClient();

  const { data: target, error: targetError } = await supabase
    .from("roadmap_nodes")
    .select("id, parent_id, branch_side, sort_order")
    .eq("id", nodeId)
    .eq("roadmap_id", roadmapId)
    .maybeSingle();

  if (targetError || !target) {
    return err("Node not found.");
  }

  const baseQuery = supabase
    .from("roadmap_nodes")
    .select("id, sort_order")
    .eq("roadmap_id", roadmapId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(100);

  const { data: siblings, error: siblingsError } =
    target.parent_id === null
      ? await baseQuery.is("parent_id", null)
      : await baseQuery
          .eq("parent_id", target.parent_id)
          .eq("branch_side", target.branch_side);

  if (siblingsError || !siblings) {
    logNodeError("node_reorder_fetch_failed", user.id, siblingsError ?? {});
    return err("Could not load sibling order. Please try again.");
  }

  const currentIndex = siblings.findIndex((item) => item.id === nodeId);
  if (currentIndex === -1) {
    return err("Node not found.");
  }

  const swapIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
  if (swapIndex < 0 || swapIndex >= siblings.length) {
    return ok(undefined);
  }

  const reordered = siblings.slice();
  const [moved] = reordered.splice(currentIndex, 1);
  reordered.splice(swapIndex, 0, moved);

  const updates = reordered
    .map((item, index) => ({ id: item.id, nextOrder: index, prevOrder: item.sort_order }))
    .filter((item) => item.nextOrder !== item.prevOrder);

  const results = await Promise.all(
    updates.map((item) =>
      supabase
        .from("roadmap_nodes")
        .update({ sort_order: item.nextOrder })
        .eq("id", item.id)
        .eq("roadmap_id", roadmapId),
    ),
  );

  const failed = results.find((res) => res.error);
  if (failed?.error) {
    logNodeError("node_reorder_update_failed", user.id, failed.error);
    return err(
      getDatabaseErrorMessage(failed.error, "Could not reorder nodes."),
    );
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok(undefined);
}

export async function deleteNodeAction(
  input: DeleteNodeInput,
): Promise<ActionResult<void>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to delete nodes.");
  }

  const parsed = deleteNodeSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid node identifier.", zodFieldErrors(parsed.error));
  }

  const { nodeId, roadmapId } = parsed.data;
  const supabase = await createClient();

  const { error, count } = await supabase
    .from("roadmap_nodes")
    .delete({ count: "exact" })
    .eq("id", nodeId)
    .eq("roadmap_id", roadmapId);

  if (error) {
    logNodeError("node_delete_failed", user.id, error);
    return err(getDatabaseErrorMessage(error, "Could not delete this node."));
  }

  if (!count) {
    return err("Node not found or you do not have permission to delete it.");
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok(undefined);
}

export async function addTaskAction(
  input: AddTaskInput,
): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to add sub-tasks.");
  }

  const parsed = addTaskSchema.safeParse(input);
  if (!parsed.success) {
    return err("Please enter a sub-task title.", zodFieldErrors(parsed.error));
  }

  const { nodeId, roadmapId, title } = parsed.data;
  const supabase = await createClient();

  const { data: latest } = await supabase
    .from("roadmap_node_tasks")
    .select("sort_order")
    .eq("node_id", nodeId)
    .eq("roadmap_id", roadmapId)
    .order("sort_order", { ascending: false })
    .limit(1);

  const nextSortOrder =
    latest && latest.length > 0 ? latest[0].sort_order + 1 : 0;

  const { data: task, error } = await supabase
    .from("roadmap_node_tasks")
    .insert({
      node_id: nodeId,
      roadmap_id: roadmapId,
      title,
      is_completed: false,
      sort_order: nextSortOrder,
    })
    .select("id")
    .single();

  if (error || !task) {
    logNodeError("task_create_failed", user.id, error ?? {});
    return err(getDatabaseErrorMessage(error, "Could not add this sub-task."));
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok({ id: task.id });
}

export async function toggleTaskAction(
  input: ToggleTaskInput,
): Promise<ActionResult<void>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to update sub-tasks.");
  }

  const parsed = toggleTaskSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid sub-task update.", zodFieldErrors(parsed.error));
  }

  const { taskId, roadmapId, isCompleted } = parsed.data;
  const supabase = await createClient();

  const { error, count } = await supabase
    .from("roadmap_node_tasks")
    .update({ is_completed: isCompleted }, { count: "exact" })
    .eq("id", taskId)
    .eq("roadmap_id", roadmapId);

  if (error) {
    logNodeError("task_toggle_failed", user.id, error);
    return err(getDatabaseErrorMessage(error, "Could not update sub-task."));
  }

  if (!count) {
    return err("Sub-task not found or you do not have edit access.");
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok(undefined);
}

export async function deleteTaskAction(
  input: DeleteTaskInput,
): Promise<ActionResult<void>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to delete sub-tasks.");
  }

  const parsed = deleteTaskSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid sub-task identifier.", zodFieldErrors(parsed.error));
  }

  const { taskId, roadmapId } = parsed.data;
  const supabase = await createClient();

  const { error, count } = await supabase
    .from("roadmap_node_tasks")
    .delete({ count: "exact" })
    .eq("id", taskId)
    .eq("roadmap_id", roadmapId);

  if (error) {
    logNodeError("task_delete_failed", user.id, error);
    return err(getDatabaseErrorMessage(error, "Could not delete sub-task."));
  }

  if (!count) {
    return err("Sub-task not found or you do not have edit access.");
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok(undefined);
}

export async function addLinkAction(
  input: AddLinkInput,
): Promise<ActionResult<{ id: string; url: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to add reference links.");
  }

  const parsed = addLinkSchema.safeParse(input);
  if (!parsed.success) {
    return err(
      "Please enter a valid title and web URL.",
      zodFieldErrors(parsed.error),
    );
  }

  const { nodeId, roadmapId, title, url } = parsed.data;
  const supabase = await createClient();

  const { data: link, error } = await supabase
    .from("roadmap_node_links")
    .insert({
      node_id: nodeId,
      roadmap_id: roadmapId,
      title,
      url,
    })
    .select("id, url")
    .single();

  if (error || !link) {
    logNodeError("link_create_failed", user.id, error ?? {});
    return err(getDatabaseErrorMessage(error, "Could not add this link."));
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok({ id: link.id, url: link.url });
}

export async function deleteLinkAction(
  input: DeleteLinkInput,
): Promise<ActionResult<void>> {
  const user = await getCurrentUser();
  if (!user) {
    return err("Please sign in to delete reference links.");
  }

  const parsed = deleteLinkSchema.safeParse(input);
  if (!parsed.success) {
    return err("Invalid link identifier.", zodFieldErrors(parsed.error));
  }

  const { linkId, roadmapId } = parsed.data;
  const supabase = await createClient();

  const { error, count } = await supabase
    .from("roadmap_node_links")
    .delete({ count: "exact" })
    .eq("id", linkId)
    .eq("roadmap_id", roadmapId);

  if (error) {
    logNodeError("link_delete_failed", user.id, error);
    return err(getDatabaseErrorMessage(error, "Could not delete this link."));
  }

  if (!count) {
    return err("Link not found or you do not have edit access.");
  }

  revalidatePath(`/roadmaps/${roadmapId}`);
  return ok(undefined);
}
