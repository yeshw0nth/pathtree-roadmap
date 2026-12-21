"use client";

import { Check, Loader2 } from "lucide-react";
import {
  CONNECTOR_STYLES,
  NODE_PRIORITIES,
  NODE_STATUSES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type BranchSide,
  type ConnectorStyle,
  type NodePriority,
  type NodeStatus,
} from "@/lib/roadmap-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface NodeMetaFormProps {
  isBranch: boolean;
  canEdit: boolean;
  title: string;
  status: NodeStatus;
  priority: NodePriority;
  dueDate: string;
  branchSide: BranchSide;
  connectorStyle: ConnectorStyle;
  notesMd: string;
  isDirty: boolean;
  isSaving: boolean;
  saveMessage: string | null;
  onTitleChange: (val: string) => void;
  onStatusChange: (val: NodeStatus) => void;
  onPriorityChange: (val: NodePriority) => void;
  onDueDateChange: (val: string) => void;
  onBranchSideChange: (val: BranchSide) => void;
  onConnectorStyleChange: (val: ConnectorStyle) => void;
  onNotesChange: (val: string) => void;
  onSave: () => void;
}

export function NodeMetaForm({
  isBranch,
  canEdit,
  title,
  status,
  priority,
  dueDate,
  branchSide,
  connectorStyle,
  notesMd,
  isDirty,
  isSaving,
  saveMessage,
  onTitleChange,
  onStatusChange,
  onPriorityChange,
  onDueDateChange,
  onBranchSideChange,
  onConnectorStyleChange,
  onNotesChange,
  onSave,
}: NodeMetaFormProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="drawer-node-title"
          className="text-xs font-medium text-muted-foreground"
        >
          Title
        </label>
        <Input
          id="drawer-node-title"
          disabled={!canEdit}
          maxLength={140}
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          className="min-h-10 font-medium sm:min-h-9"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">Status</span>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {NODE_STATUSES.map((value) => (
            <Button
              key={value}
              type="button"
              disabled={!canEdit}
              size="sm"
              variant={status === value ? "default" : "outline"}
              onClick={() => onStatusChange(value)}
              className="min-h-10 sm:min-h-8"
            >
              {STATUS_LABELS[value]}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="drawer-priority"
            className="text-xs font-medium text-muted-foreground"
          >
            Priority
          </label>
          <select
            id="drawer-priority"
            disabled={!canEdit}
            value={priority}
            onChange={(e) => onPriorityChange(e.target.value as NodePriority)}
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
          <label
            htmlFor="drawer-due"
            className="text-xs font-medium text-muted-foreground"
          >
            Due Date
          </label>
          <Input
            id="drawer-due"
            type="date"
            disabled={!canEdit}
            value={dueDate}
            onChange={(e) => onDueDateChange(e.target.value)}
            className="min-h-10 sm:min-h-9"
          />
        </div>
      </div>

      {isBranch && canEdit && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="drawer-side"
              className="text-xs font-medium text-muted-foreground"
            >
              Branch Side
            </label>
            <select
              id="drawer-side"
              value={branchSide}
              onChange={(e) => onBranchSideChange(e.target.value as BranchSide)}
              className="min-h-10 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9"
            >
              <option value="left">Left Side</option>
              <option value="right">Right Side</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="drawer-connector"
              className="text-xs font-medium text-muted-foreground"
            >
              Connector Line
            </label>
            <select
              id="drawer-connector"
              value={connectorStyle}
              onChange={(e) =>
                onConnectorStyleChange(e.target.value as ConnectorStyle)
              }
              className="min-h-10 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9"
            >
              {CONNECTOR_STYLES.map((style) => (
                <option key={style} value={style}>
                  {style === "solid" ? "Solid" : "Dotted"}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="drawer-notes"
            className="text-xs font-medium text-muted-foreground"
          >
            Notes (Markdown supported)
          </label>
          {isDirty && (
            <span className="text-[11px] font-medium text-status-progress-fg">
              Unsaved changes
            </span>
          )}
        </div>
        <Textarea
          id="drawer-notes"
          disabled={!canEdit}
          rows={5}
          value={notesMd}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Write context, key takeaways, or step-by-step instructions…"
          className="leading-relaxed"
        />
      </div>

      {canEdit && (
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs">
            {saveMessage && (
              <span className="inline-flex items-center gap-1 text-status-done-fg">
                <Check className="size-3.5" />
                {saveMessage}
              </span>
            )}
          </div>
          <Button
            type="button"
            disabled={isSaving || !isDirty}
            onClick={onSave}
            className="min-h-10 sm:min-h-9"
          >
            {isSaving && <Loader2 className="size-4 animate-spin" />}
            Save Changes
          </Button>
        </div>
      )}
    </div>
  );
}
