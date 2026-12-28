import type { NodeStatus } from "@/lib/roadmap-utils";
import type { CanvasNodeData, CanvasTask } from "@/lib/schemas/canvas";

/**
 * Single source of truth for deriving a roadmap node's status from its checklist.
 * - Empty checklist (`0/0`): preserves `currentStatus`.
 * - `skipped` guard: preserves manual `skipped` status when `checked === 0`.
 * - `checked === total`: `"done"`.
 * - `0 < checked < total`: `"in_progress"`.
 * - `checked === 0`: `"pending"`.
 */
export function syncNodeStatusFromChecklist(
  tasks: ReadonlyArray<CanvasTask>,
  currentStatus: NodeStatus,
): NodeStatus {
  if (tasks.length === 0) return currentStatus;
  const doneCount = tasks.filter((t) => t.isCompleted).length;
  if (doneCount === tasks.length) return "done";
  if (doneCount > 0) return "in_progress";
  return currentStatus === "skipped" ? "skipped" : "pending";
}

/**
 * Returns a patch updating both `tasks` and the derived `status` whenever a
 * sub-task is toggled, added, or deleted.
 */
export function buildSyncedChecklistPatch(
  current: Pick<CanvasNodeData, "status">,
  nextTasks: CanvasTask[],
): Partial<CanvasNodeData> {
  return {
    tasks: nextTasks,
    status: syncNodeStatusFromChecklist(nextTasks, current.status as NodeStatus),
  };
}

/**
 * Toggles a single sub-task checkbox and syncs the node status bi-directionally.
 */
export function toggleNodeTaskWithSync(
  data: Pick<CanvasNodeData, "tasks" | "status">,
  taskId: string,
): Partial<CanvasNodeData> {
  const nextTasks = data.tasks.map((task) =>
    task.id === taskId ? { ...task, isCompleted: !task.isCompleted } : task,
  );
  return buildSyncedChecklistPatch(data, nextTasks);
}

/**
 * Adds a new unchecked sub-task; if the node was `done`, automatically demotes
 * it to `in_progress` (if previous tasks are checked) or `pending`.
 */
export function addNodeTaskWithSync(
  data: Pick<CanvasNodeData, "tasks" | "status">,
  newTask: CanvasTask,
): Partial<CanvasNodeData> {
  const nextTasks = [...data.tasks, newTask];
  return buildSyncedChecklistPatch(data, nextTasks);
}

/**
 * Deletes a sub-task; if only checked tasks remain (`4/4`), automatically promotes
 * the node to `done`. If `0/0` remain, preserves the current manual status.
 */
export function deleteNodeTaskWithSync(
  data: Pick<CanvasNodeData, "tasks" | "status">,
  taskId: string,
): Partial<CanvasNodeData> {
  const nextTasks = data.tasks.filter((task) => task.id !== taskId);
  return buildSyncedChecklistPatch(data, nextTasks);
}

/**
 * Applies a manual status change directly on a node:
 * - Setting `"done"` checks all sub-tasks (`isCompleted: true`).
 * - Switching `"done"` -> `"pending"` unchecks all sub-tasks (`isCompleted: false`).
 * - Other transitions (`in_progress`, `skipped`, `pending` -> `in_progress`) preserve existing ticks.
 */
export function applyManualNodeStatusWithChecklist(
  data: Pick<CanvasNodeData, "tasks" | "status">,
  nextStatus: NodeStatus,
): Partial<CanvasNodeData> {
  if (data.tasks.length === 0) {
    return { status: nextStatus };
  }
  if (nextStatus === "done") {
    return {
      status: "done",
      tasks: data.tasks.map((task) => ({ ...task, isCompleted: true })),
    };
  }
  if (data.status === "done" && nextStatus === "pending") {
    return {
      status: "pending",
      tasks: data.tasks.map((task) => ({ ...task, isCompleted: false })),
    };
  }
  return { status: nextStatus };
}

/**
 * Convenience toggle for the node's main status circle (`done <-> pending`).
 */
export function toggleNodeDoneWithChecklist(
  data: Pick<CanvasNodeData, "tasks" | "status">,
): Partial<CanvasNodeData> {
  const nextStatus: NodeStatus = data.status === "done" ? "pending" : "done";
  return applyManualNodeStatusWithChecklist(data, nextStatus);
}
