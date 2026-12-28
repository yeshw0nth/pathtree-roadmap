"use client";

import type { RoadmapDetailData } from "@/lib/dal/roadmaps";
import type { CanvasData, CanvasNode, CanvasNodeData } from "@/lib/schemas/canvas";
import { CanvasNodeInspector } from "@/components/canvas/CanvasNodeInspector";
import { PaperContextMenu } from "@/components/canvas/PaperContextMenu";
import type { PaperMenuCallbacks, PaperMenuTarget } from "@/components/canvas/context-menu-items";
import { StickerPickerSheet } from "@/components/canvas/StickerPickerSheet";
import { ShareCollaborateDialog } from "@/components/roadmap/ShareCollaborateDialog";

interface WorkspaceOverlaysProps {
  data: RoadmapDetailData;
  appUrl: string;
  canEdit: boolean;
  canShare: boolean;
  menuTarget: PaperMenuTarget | null;
  menuCallbacks: PaperMenuCallbacks;
  onCloseMenu: () => void;
  picker: { open: boolean; mode: "sticker" | "stamp"; targetNodeId?: string; dropPos?: { x: number; y: number } };
  stampKey?: string;
  onPickerOpenChange: (open: boolean) => void;
  onPickArt: (key: string | null) => void;
  inspectedNode: CanvasNode | null;
  onCloseInspector: () => void;
  onUpdateNode: (nodeId: string, patch: Partial<CanvasNodeData>) => void;
  onDeleteNode: (nodeId: string) => void;
  shareOpen: boolean;
  onShareOpenChange: (open: boolean) => void;
  onShareMutated: () => void;
  onApplyCanvas?: (next: CanvasData) => void;
}

export function WorkspaceOverlays({
  data, appUrl, canEdit, canShare,
  menuTarget, menuCallbacks, onCloseMenu,
  picker, stampKey, onPickerOpenChange, onPickArt,
  inspectedNode, onCloseInspector, onUpdateNode, onDeleteNode,
  shareOpen, onShareOpenChange, onShareMutated,
}: WorkspaceOverlaysProps) {
  return (
    <>
      <PaperContextMenu
        target={menuTarget}
        onClose={onCloseMenu}
        callbacks={menuCallbacks}
      />

      <StickerPickerSheet
        open={picker.open}
        mode={picker.mode}
        currentStampKey={stampKey}
        onOpenChange={onPickerOpenChange}
        onPick={onPickArt}
      />

      <CanvasNodeInspector
        node={inspectedNode}
        canEdit={canEdit}
        onClose={onCloseInspector}
        onUpdateNode={onUpdateNode}
        onDeleteNode={onDeleteNode}
      />

      {canShare && (
        <ShareCollaborateDialog
          open={shareOpen}
          onOpenChange={onShareOpenChange}
          roadmap={data.roadmap}
          members={data.members}
          invites={data.invites}
          appUrl={appUrl}
          onMutated={onShareMutated}
        />
      )}
    </>
  );
}
