"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import {
  addTaskAction,
  deleteTaskAction,
  toggleTaskAction,
} from "@/lib/actions/nodes";
import type { RoadmapTaskItem } from "@/lib/dal/roadmaps";
import { calculateChecklistProgress } from "@/lib/roadmap-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface NodeTasksSectionProps {
  roadmapId: string;
  nodeId: string;
  tasks: RoadmapTaskItem[];
  canEdit: boolean;
  onChanged: () => void;
}

export function NodeTasksSection({
  roadmapId,
  nodeId,
  tasks,
  canEdit,
  onChanged,
}: NodeTasksSectionProps) {
  const [newTitle, setNewTitle] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [isAdding, startAdd] = useTransition();
  const [isMutating, startMutate] = useTransition();

  const ratio = calculateChecklistProgress(tasks);

  function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;

    setErrorMessage(null);
    startAdd(async () => {
      const result = await addTaskAction({
        roadmapId,
        nodeId,
        title: trimmed,
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      setNewTitle("");
      onChanged();
    });
  }

  function handleToggle(task: RoadmapTaskItem) {
    setErrorMessage(null);
    setPendingTaskId(task.id);
    startMutate(async () => {
      const result = await toggleTaskAction({
        taskId: task.id,
        roadmapId,
        isCompleted: !task.is_completed,
      });
      setPendingTaskId(null);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      onChanged();
    });
  }

  function handleDelete(taskId: string) {
    setErrorMessage(null);
    setPendingTaskId(taskId);
    startMutate(async () => {
      const result = await deleteTaskAction({ taskId, roadmapId });
      setPendingTaskId(null);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      onChanged();
    });
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Sub-tasks</h3>
        {ratio.total > 0 && (
          <span className="text-xs tabular-nums text-muted-foreground">
            {ratio.done}/{ratio.total} complete
          </span>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMessage}
        </div>
      )}

      {tasks.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
          No sub-tasks yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {tasks.map((task) => {
            const busy = isMutating && pendingTaskId === task.id;
            return (
              <li
                key={task.id}
                className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-2 py-1 sm:min-h-10 sm:py-1.5"
              >
                <button
                  type="button"
                  disabled={!canEdit || busy}
                  onClick={() => handleToggle(task)}
                  aria-label={
                    task.is_completed
                      ? `Mark "${task.title}" incomplete`
                      : `Mark "${task.title}" complete`
                  }
                  className="flex size-10 shrink-0 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default sm:size-7"
                >
                  <span
                    className={`flex size-5 items-center justify-center rounded border transition-colors ${
                      task.is_completed
                        ? "border-status-done-fg bg-status-done-fg text-background"
                        : "border-input bg-background hover:bg-muted"
                    }`}
                  >
                    {busy ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : task.is_completed ? (
                      <Check className="size-3.5 stroke-[2.5]" />
                    ) : null}
                  </span>
                </button>
                <span
                  className={`min-w-0 flex-1 break-words text-sm ${
                    task.is_completed
                      ? "text-muted-foreground line-through"
                      : "text-foreground"
                  }`}
                >
                  {task.title}
                </span>
                {canEdit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={busy}
                    aria-label={`Delete sub-task "${task.title}"`}
                    onClick={() => handleDelete(task.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && (
        <form onSubmit={handleAdd} className="flex gap-2">
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            maxLength={200}
            placeholder="Add a checklist item…"
            aria-label="New sub-task title"
            className="min-h-10 sm:min-h-8"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={isAdding || !newTitle.trim()}
            className="min-h-10 shrink-0 sm:min-h-8"
          >
            {isAdding ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            Add
          </Button>
        </form>
      )}
    </section>
  );
}
