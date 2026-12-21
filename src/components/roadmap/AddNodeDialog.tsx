"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { createNodeAction } from "@/lib/actions/nodes";
import type { FieldErrors } from "@/lib/action-result";
import {
  CONNECTOR_STYLES,
  NODE_PRIORITIES,
  PRIORITY_LABELS,
  type BranchSide,
  type ConnectorStyle,
  type NodePriority,
} from "@/lib/roadmap-utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export interface AddNodeTarget {
  parentId: string | null;
  branchSide: BranchSide;
  parentTitle?: string;
}

interface AddNodeDialogProps {
  roadmapId: string;
  target: AddNodeTarget | null;
  onClose: () => void;
  onCreated: (nodeId: string) => void;
}

export function AddNodeDialog({
  roadmapId,
  target,
  onClose,
  onCreated,
}: AddNodeDialogProps) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<NodePriority>("core");
  const [connectorStyle, setConnectorStyle] = useState<ConnectorStyle>("solid");
  const [dueDate, setDueDate] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  const isBranch = Boolean(target?.parentId);

  function resetAndClose() {
    setTitle("");
    setPriority("core");
    setConnectorStyle("solid");
    setDueDate("");
    setErrorMessage(null);
    setFieldErrors({});
    onClose();
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target) return;
    setErrorMessage(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await createNodeAction({
        roadmapId,
        parentId: target.parentId,
        nodeKind: isBranch ? "branch" : "milestone",
        branchSide: isBranch ? target.branchSide : "center",
        connectorStyle,
        title,
        priority,
        dueDate: dueDate || null,
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }
      const createdId = result.data.id;
      resetAndClose();
      onCreated(createdId);
    });
  }

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => { if (!open) resetAndClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isBranch ? `Add ${target?.branchSide === "left" ? "left" : "right"} branch` : "Add milestone"}
          </DialogTitle>
          <DialogDescription>
            {isBranch && target?.parentTitle
              ? `Attach a supporting topic under "${target.parentTitle}".`
              : "Append a new core step along your central roadmap spine."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {errorMessage && (
            <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errorMessage}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-node-title" className="text-sm font-medium">Title</label>
            <Input
              id="new-node-title"
              required
              autoFocus
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isBranch ? "e.g. Read MDN Docs" : "e.g. Week 1: HTTP Fundamentals"}
              className="min-h-11 sm:min-h-9"
              aria-invalid={Boolean(fieldErrors.title)}
            />
            {fieldErrors.title?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-node-priority" className="text-sm font-medium">Priority</label>
              <select
                id="new-node-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as NodePriority)}
                className="min-h-11 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9"
              >
                {NODE_PRIORITIES.map((value) => (
                  <option key={value} value={value}>{PRIORITY_LABELS[value]}</option>
                ))}
              </select>
            </div>

            {isBranch ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="new-node-connector" className="text-sm font-medium">Connector</label>
                <select
                  id="new-node-connector"
                  value={connectorStyle}
                  onChange={(e) => setConnectorStyle(e.target.value as ConnectorStyle)}
                  className="min-h-11 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9"
                >
                  {CONNECTOR_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style === "solid" ? "Solid (Direct)" : "Dotted (Optional)"}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="new-node-due" className="text-sm font-medium">
                  Due date <span className="text-muted-foreground">(opt.)</span>
                </label>
                <Input
                  id="new-node-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="min-h-11 sm:min-h-9"
                />
              </div>
            )}
          </div>

          {isBranch && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-node-branch-due" className="text-sm font-medium">
                Due date <span className="text-muted-foreground">(optional)</span>
              </label>
              <Input
                id="new-node-branch-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-h-11 sm:min-h-9"
              />
            </div>
          )}

          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isPending} className="min-h-11 sm:min-h-9">
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              {isBranch ? "Add Branch" : "Add Milestone"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
