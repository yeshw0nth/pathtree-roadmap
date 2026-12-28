"use client";

import { CANVAS_COLOR_META } from "@/lib/canvas-utils";
import { applyManualNodeStatusWithChecklist } from "@/lib/checklist-sync";
import {
  NODE_PRIORITIES,
  NODE_STATUSES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type NodePriority,
  type NodeStatus,
} from "@/lib/roadmap-utils";
import {
  CANVAS_NODE_COLORS,
  type CanvasNode,
  type CanvasNodeColor,
  type CanvasNodeData,
} from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface CanvasInspectorMetaProps {
  node: CanvasNode;
  canEdit: boolean;
  onUpdateNode: (nodeId: string, patch: Partial<CanvasNodeData>) => void;
}

export function CanvasInspectorMeta({
  node,
  canEdit,
  onUpdateNode,
}: CanvasInspectorMetaProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="inspector-title" className="text-xs font-medium text-muted-foreground">
          Title
        </label>
        <Input
          id="inspector-title"
          disabled={!canEdit}
          maxLength={140}
          value={node.data.title}
          onChange={(e) => onUpdateNode(node.id, { title: e.target.value || "Untitled" })}
          className="min-h-10 font-hand text-base font-semibold sm:min-h-9"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">Status Stamp</span>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {NODE_STATUSES.map((status) => (
            <Button
              key={status}
              type="button"
              disabled={!canEdit}
              size="sm"
              variant={node.data.status === status ? "default" : "outline"}
              onClick={() => onUpdateNode(node.id, applyManualNodeStatusWithChecklist(node.data, status as NodeStatus))}
              className="min-h-9 text-xs"
            >
              {STATUS_LABELS[status]}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">Highlighter Color</span>
        <div className="flex flex-wrap gap-2">
          {CANVAS_NODE_COLORS.map((color) => {
            const meta = CANVAS_COLOR_META[color];
            const active = node.data.color === color;
            return (
              <button
                key={color}
                type="button"
                disabled={!canEdit}
                aria-label={`Set color to ${meta.label}`}
                aria-pressed={active}
                onClick={() => onUpdateNode(node.id, { color: color as CanvasNodeColor })}
                className={`flex size-9 items-center justify-center rounded-full border-2 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 ${meta.swatchClass} ${
                  active ? "scale-110 ring-2 ring-ring ring-offset-2 ring-offset-card" : ""
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="inspector-priority" className="text-xs font-medium text-muted-foreground">
            Priority
          </label>
          <select
            id="inspector-priority"
            disabled={!canEdit}
            value={node.data.priority}
            onChange={(e) => onUpdateNode(node.id, { priority: e.target.value as NodePriority })}
            className="min-h-10 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:min-h-9"
          >
            {NODE_PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {PRIORITY_LABELS[value]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="inspector-due" className="text-xs font-medium text-muted-foreground">
            Due Date
          </label>
          <Input
            id="inspector-due"
            type="date"
            disabled={!canEdit}
            value={node.data.dueDate ?? ""}
            onChange={(e) => onUpdateNode(node.id, { dueDate: e.target.value || null })}
            className="min-h-10 sm:min-h-9"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="inspector-notes" className="text-xs font-medium text-muted-foreground">
          Notes
        </label>
        <Textarea
          id="inspector-notes"
          disabled={!canEdit}
          rows={4}
          maxLength={20000}
          value={node.data.notesMd}
          onChange={(e) => onUpdateNode(node.id, { notesMd: e.target.value })}
          placeholder="Jot down takeaways, key links, or steps…"
          className="leading-relaxed"
        />
      </div>
    </div>
  );
}
