"use client";

import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import type { CanvasTask } from "@/lib/schemas/canvas";

interface InlineNodeChecklistProps {
  nodeId: string;
  tasks: CanvasTask[];
  canEdit: boolean;
  onToggleTask: (nodeId: string, taskId: string) => void;
  onAddTask: (nodeId: string, title: string) => void;
  onDeleteTask: (nodeId: string, taskId: string) => void;
}

/**
 * Expandable inline sub-task checklist rendered directly inside colored roadmap
 * cards. All interactive areas carry `nodrag nopan nowheel` so ticking, scrolling,
 * or typing never drags the node, pans the canvas, or hijacks into the drawer.
 */
export function InlineNodeChecklist({
  nodeId,
  tasks,
  canEdit,
  onToggleTask,
  onAddTask,
  onDeleteTask,
}: InlineNodeChecklistProps) {
  const [draft, setDraft] = useState("");

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onAddTask(nodeId, trimmed);
    setDraft("");
  }

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      className="nodrag nopan nowheel mt-1 flex flex-col gap-1.5 border-t border-current/15 pt-2"
    >
      {tasks.length === 0 ? (
        <p className="font-sans text-[11px] opacity-65">No sub-tasks yet.</p>
      ) : (
        <ul className="nodrag nopan nowheel flex max-h-64 flex-col gap-1 overflow-y-auto pr-0.5">
          {tasks.map((task) => (
            <li
              key={task.id}
              className="group/task flex min-h-8 items-start gap-1.5 rounded-md px-1 py-1 font-sans text-xs transition-colors hover:bg-current/8"
            >
              <button
                type="button"
                disabled={!canEdit}
                aria-label={
                  task.isCompleted
                    ? `Mark "${task.title}" incomplete`
                    : `Mark "${task.title}" complete`
                }
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleTask(nodeId, task.id);
                }}
                className="nodrag nopan mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border border-current/40 bg-background/70 transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-75"
              >
                {task.isCompleted && (
                  <Check className="size-3.5 stroke-[2.6] text-status-done-fg" />
                )}
              </button>
              <span
                className={`min-w-0 flex-1 break-words leading-snug ${
                  task.isCompleted ? "line-through opacity-60" : ""
                }`}
              >
                {task.title}
              </span>
              {canEdit && (
                <button
                  type="button"
                  aria-label={`Delete task "${task.title}"`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteTask(nodeId, task.id);
                  }}
                  className="nodrag nopan flex size-5 shrink-0 items-center justify-center rounded opacity-45 transition-opacity hover:bg-current/10 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-3" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <form onSubmit={handleAdd} className="nodrag nopan flex items-center gap-1 pt-0.5">
          <input
            type="text"
            value={draft}
            maxLength={200}
            placeholder="+ Add task…"
            aria-label="Add inline sub-task"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            className="nodrag nopan min-h-8 min-w-0 flex-1 rounded-md border border-current/25 bg-background/80 px-2 py-1 font-sans text-xs text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Add sub-task"
            className="nodrag nopan flex size-8 shrink-0 items-center justify-center rounded-md border border-current/25 bg-background/80 text-foreground transition-colors hover:bg-background disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-3.5" />
          </button>
        </form>
      )}
    </div>
  );
}
