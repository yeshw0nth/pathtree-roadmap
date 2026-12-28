"use client";

import { memo } from "react";
import type { Node, NodeProps } from "@xyflow/react";
import { getNodeKind } from "@/lib/canvas-utils";
import type { CanvasHandleId, CanvasNodeData } from "@/lib/schemas/canvas";
import { SketchCardNodeView } from "@/components/canvas/SketchCardNodeView";
import { SketchRoadmapNodeView } from "@/components/canvas/SketchRoadmapNodeView";
import { StickerNodeView } from "@/components/canvas/StickerNodeView";
import { StickyNoteNodeView } from "@/components/canvas/StickyNoteNodeView";

export interface SketchNodeExtra extends CanvasNodeData {
  canEdit?: boolean;
  todayIso?: string;
  dimmed?: boolean;
  expanded?: boolean;
  autoFocusTitle?: boolean;
  onClearAutoFocus?: () => void;
  onToggleExpand?: (nodeId: string) => void;
  onSprout?: (sourceNodeId: string, direction: CanvasHandleId) => void;
  onToggleDone?: (nodeId: string) => void;
  onToggleTask?: (nodeId: string, taskId: string) => void;
  onAddTask?: (nodeId: string, title: string) => void;
  onDeleteTask?: (nodeId: string, taskId: string) => void;
  onCommitTitle?: (nodeId: string, nextTitle: string) => void;
  onUpdateData?: (nodeId: string, patch: Partial<CanvasNodeData>) => void;
  onDeleteNode?: (nodeId: string) => void;
  onOpenMenu?: (nodeId: string, clientX: number, clientY: number) => void;
  onOpenDetails?: (nodeId: string) => void;
  onFocusBranch?: (nodeId: string) => void;
  onOpenStampPicker?: (nodeId: string) => void;
  onPromoteSticky?: (nodeId: string) => void;
  [key: string]: unknown;
}

export type SketchFlowNode = Node<SketchNodeExtra, "sketch">;

function SketchNodeComponent({ id, data, selected }: NodeProps<SketchFlowNode>) {
  const kind = getNodeKind({ data });

  if (kind === "stickyNote") {
    return <StickyNoteNodeView id={id} data={data} selected={selected} />;
  }
  if (kind === "sticker") {
    return <StickerNodeView id={id} data={data} selected={selected} />;
  }
  if (kind === "sketchCard") {
    return <SketchCardNodeView id={id} data={data} selected={selected} />;
  }
  return <SketchRoadmapNodeView id={id} data={data} selected={selected} />;
}

export const SketchNode = memo(SketchNodeComponent);
