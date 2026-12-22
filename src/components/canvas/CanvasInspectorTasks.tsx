"use client";

import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { createCanvasId } from "@/lib/canvas-utils";
import type { CanvasTask } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface CanvasInspectorTasksProps {
  tasks: CanvasTask[];
  canEdit: boolean;
  onChange: (nextTasks: CanvasTask[]) => void;
}

export function CanvasInspectorTasks({
  tasks,
  canEdit,
  onChange,
}: CanvasInspectorTasksProps) {
  const [newTitle, setNewTitle] = useState("");
  const doneCount = tasks.filter((t) => t.isCompleted).length;

  function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onChange([
      ...tasks,
      { id: createCanvasId("t"), title: trimmed, isCompleted: false },
    ]);
    setNewTitle("");
  }

  function handleToggle(taskId: string) {
    onChange(
      tasks.map((task) =>
        task.id === taskId ? { ...task, isCompleted: !task.isCompleted } : task,
      ),
    );
  }

  function handleDelete(taskId: string) {
    onChange(tasks.filter((task) => task.id !== taskId));
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Checklist</h3>
        {tasks.length > 0 && (
          <span className="text-xs tabular-nums text-muted-foreground">
            {doneCount}/{tasks.length} done
          </span>
        )}
      </div>

      {tasks.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
          No sub-tasks yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {tasks.map((task) => (
            <li
              key={task.id}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-2 py-1 sm:min-h-10"
            >
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => handleToggle(task.id)}
                aria-label={
                  task.isCompleted
                    ? `Mark "${task.title}" incomplete`
                    : `Mark "${task.title}" complete`
                }
                className="flex size-9 shrink-0 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default sm:size-7"
              >
                <span
                  className={`flex size-5 items-center justify-center rounded border transition-colors ${
                    task.isCompleted
                      ? "border-status-done-fg bg-status-done-fg text-background"
                      : "border-input bg-background hover:bg-muted"
                  }`}
                >
                  {task.isCompleted && <Check className="size-3.5 stroke-[2.5]" />}
                </span>
              </button>
              <span
                className={`min-w-0 flex-1 break-words text-sm ${
                  task.isCompleted ? "text-muted-foreground line-through" : "text-foreground"
                }`}
              >
                {task.title}
              </span>
              {canEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Delete sub-task "${task.title}"`}
                  onClick={() => handleDelete(task.id)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <form onSubmit={handleAdd} className="flex gap-2">
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            maxLength={200}
            placeholder="Add checklist step…"
            aria-label="New checklist step"
            className="min-h-10 sm:min-h-8"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={!newTitle.trim()}
            className="min-h-10 shrink-0 sm:min-h-8"
          >
            <Plus className="size-4" />
            Add
          </Button>
        </form>
      )}
    </section>
  );
}
