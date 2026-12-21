"use client";

import { useEffect, useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import {
  deleteNodeAction,
  reorderNodeAction,
  updateNodeAction,
} from "@/lib/actions/nodes";
import type {
  RoadmapLinkItem,
  RoadmapNodeItem,
  RoadmapTaskItem,
} from "@/lib/dal/roadmaps";
import type {
  BranchSide,
  ConnectorStyle,
  NodePriority,
  NodeStatus,
} from "@/lib/roadmap-utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { NodeFooterActions } from "@/components/roadmap/NodeFooterActions";
import { NodeLinksSection } from "@/components/roadmap/NodeLinksSection";
import { NodeMetaForm } from "@/components/roadmap/NodeMetaForm";
import { NodeTasksSection } from "@/components/roadmap/NodeTasksSection";

interface NodeDetailDrawerProps {
  roadmapId: string;
  node: RoadmapNodeItem | null;
  tasks: RoadmapTaskItem[];
  links: RoadmapLinkItem[];
  canEdit: boolean;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onMutated: () => void;
}

export function NodeDetailDrawer({
  roadmapId,
  node,
  tasks,
  links,
  canEdit,
  onClose,
  onDirtyChange,
  onMutated,
}: NodeDetailDrawerProps) {
  const [title, setTitle] = useState(node?.title ?? "");
  const [status, setStatus] = useState<NodeStatus>((node?.status as NodeStatus) ?? "pending");
  const [priority, setPriority] = useState<NodePriority>((node?.priority as NodePriority) ?? "core");
  const [dueDate, setDueDate] = useState(node?.due_date ?? "");
  const [connectorStyle, setConnectorStyle] = useState<ConnectorStyle>((node?.connector_style as ConnectorStyle) ?? "solid");
  const [branchSide, setBranchSide] = useState<BranchSide>((node?.branch_side as BranchSide) ?? "center");
  const [notesMd, setNotesMd] = useState(node?.notes_md ?? "");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showDiscardPrompt, setShowDiscardPrompt] = useState(false);
  const [isSaving, startSave] = useTransition();
  const [isActionPending, startAction] = useTransition();

  const isDirty = Boolean(
    node &&
      canEdit &&
      (title !== node.title ||
        status !== node.status ||
        priority !== node.priority ||
        dueDate !== (node.due_date ?? "") ||
        connectorStyle !== node.connector_style ||
        branchSide !== node.branch_side ||
        notesMd !== node.notes_md),
  );

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!isDirty) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  function attemptClose() {
    if (isDirty) {
      setShowDiscardPrompt(true);
      return;
    }
    onClose();
  }

  function handleSave() {
    if (!node || !canEdit) return;
    setErrorMessage(null);
    setSaveMessage(null);
    startSave(async () => {
      const result = await updateNodeAction({
        nodeId: node.id,
        roadmapId,
        title,
        status,
        priority,
        dueDate: dueDate || null,
        connectorStyle,
        branchSide: node.parent_id ? branchSide : "center",
        notesMd,
        expectedVersion: node.version,
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      setSaveMessage("Saved");
      setShowDiscardPrompt(false);
      onMutated();
      window.setTimeout(() => setSaveMessage(null), 2000);
    });
  }

  function handleReorder(direction: "up" | "down") {
    if (!node) return;
    setErrorMessage(null);
    startAction(async () => {
      const result = await reorderNodeAction({ nodeId: node.id, roadmapId, direction });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      onMutated();
    });
  }

  function handleDelete() {
    if (!node) return;
    setErrorMessage(null);
    startAction(async () => {
      const result = await deleteNodeAction({ nodeId: node.id, roadmapId });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      onDirtyChange?.(false);
      onClose();
      onMutated();
    });
  }

  return (
    <Sheet open={Boolean(node)} onOpenChange={(open) => { if (!open) attemptClose(); }}>
      <SheetContent side="right" className="w-full overflow-y-auto p-0 sm:max-w-lg">
        {node && (
          <div className="flex min-h-full flex-col">
            <SheetHeader className="border-b border-border pr-12">
              <SheetTitle>{node.parent_id ? "Branch Details" : "Milestone Details"}</SheetTitle>
              <SheetDescription>
                {canEdit
                  ? "Update progress, notes, checklists, and reference links."
                  : "Read-only node details."}
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-1 flex-col gap-6 p-4 sm:p-5">
              {showDiscardPrompt && (
                <div role="alert" className="flex flex-col gap-2 rounded-lg border border-status-progress-border bg-status-progress p-3 text-xs text-status-progress-fg">
                  <p className="font-medium">You have unsaved changes. Discard them and close?</p>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => setShowDiscardPrompt(false)}>
                      Keep Editing
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        setShowDiscardPrompt(false);
                        onDirtyChange?.(false);
                        onClose();
                      }}
                    >
                      Discard Changes
                    </Button>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div role="alert" className="flex flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  <p>{errorMessage}</p>
                  {errorMessage.includes("Reload") && (
                    <Button type="button" size="sm" variant="outline" onClick={onMutated} className="self-start">
                      <RefreshCw className="size-3.5" />
                      Reload Latest
                    </Button>
                  )}
                </div>
              )}

              <NodeMetaForm
                isBranch={Boolean(node.parent_id)} canEdit={canEdit}
                title={title} status={status} priority={priority} dueDate={dueDate}
                branchSide={branchSide} connectorStyle={connectorStyle} notesMd={notesMd}
                isDirty={isDirty} isSaving={isSaving} saveMessage={saveMessage}
                onTitleChange={setTitle} onStatusChange={setStatus} onPriorityChange={setPriority}
                onDueDateChange={setDueDate} onBranchSideChange={setBranchSide}
                onConnectorStyleChange={setConnectorStyle} onNotesChange={setNotesMd} onSave={handleSave}
              />

              <Separator />
              <NodeTasksSection roadmapId={roadmapId} nodeId={node.id} tasks={tasks} canEdit={canEdit} onChanged={onMutated} />
              <Separator />
              <NodeLinksSection roadmapId={roadmapId} nodeId={node.id} links={links} canEdit={canEdit} onChanged={onMutated} />

              {canEdit && (
                <>
                  <Separator />
                  <NodeFooterActions
                    confirmDelete={confirmDelete}
                    isActionPending={isActionPending}
                    onReorder={handleReorder}
                    onRequestDelete={() => setConfirmDelete(true)}
                    onCancelDelete={() => setConfirmDelete(false)}
                    onConfirmDelete={handleDelete}
                  />
                </>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
