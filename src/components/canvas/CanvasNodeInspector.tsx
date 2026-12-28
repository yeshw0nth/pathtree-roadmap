"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { buildSyncedChecklistPatch } from "@/lib/checklist-sync";
import type { CanvasNode, CanvasNodeData } from "@/lib/schemas/canvas";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CanvasInspectorLinks } from "@/components/canvas/CanvasInspectorLinks";
import { CanvasInspectorMeta } from "@/components/canvas/CanvasInspectorMeta";
import { CanvasInspectorTasks } from "@/components/canvas/CanvasInspectorTasks";

interface CanvasNodeInspectorProps {
  node: CanvasNode | null;
  canEdit: boolean;
  onClose: () => void;
  onUpdateNode: (nodeId: string, patch: Partial<CanvasNodeData>) => void;
  onDeleteNode: (nodeId: string) => void;
}

export function CanvasNodeInspector({
  node,
  canEdit,
  onClose,
  onUpdateNode,
  onDeleteNode,
}: CanvasNodeInspectorProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <Sheet
      open={Boolean(node)}
      modal={false}
      onOpenChange={(open) => {
        if (!open) {
          setConfirmDelete(false);
          onClose();
        }
      }}
    >
      <SheetContent
        side="right"
        className="w-full overflow-y-auto border-l border-border bg-card p-0 sm:max-w-md sketch-shadow"
      >
        {node && (
          <div className="flex min-h-full flex-col">
            <SheetHeader className="border-b border-border pr-12">
              <SheetTitle className="font-hand text-lg">
                {node.data.isMilestone ? "Milestone Card" : "Idea Card"}
              </SheetTitle>
              <SheetDescription>
                {canEdit
                  ? "Edits update the canvas live and autosave automatically."
                  : "Read-only node details."}
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-1 flex-col gap-5 p-4 sm:p-5">
              <CanvasInspectorMeta node={node} canEdit={canEdit} onUpdateNode={onUpdateNode} />
              <Separator />
              <CanvasInspectorTasks
                tasks={node.data.tasks}
                canEdit={canEdit}
                onChange={(tasks) => onUpdateNode(node.id, buildSyncedChecklistPatch(node.data, tasks))}
              />
              <Separator />
              <CanvasInspectorLinks
                links={node.data.links}
                canEdit={canEdit}
                onChange={(links) => onUpdateNode(node.id, { links })}
              />

              {canEdit && (
                <>
                  <Separator />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onUpdateNode(node.id, { isMilestone: !node.data.isMilestone })}
                    >
                      {node.data.isMilestone ? "Demote to Branch" : "Mark as Milestone"}
                    </Button>

                    {confirmDelete ? (
                      <div className="flex items-center gap-1.5">
                        <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            setConfirmDelete(false);
                            onDeleteNode(node.id);
                          }}
                        >
                          Confirm
                        </Button>
                      </div>
                    ) : (
                      <Button type="button" variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
                        <Trash2 className="size-3.5" />
                        Delete
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
