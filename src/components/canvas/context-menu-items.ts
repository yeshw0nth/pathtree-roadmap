import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  Focus,
  LayoutGrid,
  List,
  Maximize2,
  Minus,
  Palette,
  PanelRight,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Shapes,
  Sparkles,
  Stamp as StampIcon,
  StickyNote,
  Trash2,
} from "lucide-react";
import { CANVAS_COLOR_META } from "@/lib/canvas-utils";
import type { NodePriority, NodeStatus } from "@/lib/roadmap-utils";
import {
  CANVAS_NODE_COLORS,
  type CanvasEdge,
  type CanvasHandleId,
  type CanvasNode,
  type CanvasNodeColor,
} from "@/lib/schemas/canvas";

export type PaperMenuTarget =
  | { kind: "node"; node: CanvasNode; clientX: number; clientY: number }
  | { kind: "sticky"; node: CanvasNode; clientX: number; clientY: number }
  | { kind: "artifact"; node: CanvasNode; clientX: number; clientY: number }
  | { kind: "edge"; edge: CanvasEdge; clientX: number; clientY: number }
  | { kind: "canvas"; flowPos: { x: number; y: number }; clientX: number; clientY: number };

export type PaperMenuItem =
  | { type: "label"; id: string; label: string }
  | { type: "separator"; id: string }
  | {
      type: "action";
      id: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      destructive?: boolean;
      active?: boolean;
      onSelect: () => void;
    }
  | {
      type: "colors";
      id: string;
      current: CanvasNodeColor;
      onPick: (color: CanvasNodeColor) => void;
    };

export interface PaperMenuCallbacks {
  canEdit: boolean;
  hasPreTidySnapshot: boolean;
  onOpenDetails: (nodeId: string) => void;
  onSprout: (nodeId: string, dir: CanvasHandleId) => void;
  onSetStatus: (nodeId: string, status: NodeStatus) => void;
  onSetPriority: (nodeId: string, priority: NodePriority) => void;
  onSetColor: (nodeId: string, color: CanvasNodeColor) => void;
  onOpenStampPicker: (nodeId: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onFocusBranch: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onTogglePinStraight: (nodeId: string) => void;
  onPromoteSticky: (nodeId: string) => void;
  onAddMilestoneAt: (pos: { x: number; y: number }) => void;
  onAddStickyAt: (pos: { x: number; y: number }) => void;
  onAddSketchAt: (pos: { x: number; y: number }) => void;
  onOpenStickerDropAt: (pos: { x: number; y: number }) => void;
  onTidyOrUntidy: () => void;
  onFitView: () => void;
  onSwitchToList: () => void;
  onToggleEdgeStyle: (edgeId: string) => void;
  onReverseEdge: (edgeId: string) => void;
  onEditEdgeLabel: (edgeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

export function buildPaperMenuItems(
  target: PaperMenuTarget,
  cb: PaperMenuCallbacks,
): PaperMenuItem[] {
  if (target.kind === "node") {
    const id = target.node.id;
    const items: PaperMenuItem[] = [
      { type: "label", id: "lbl-node", label: target.node.data.title.slice(0, 26) },
      { type: "action", id: "details", label: "Open Details", icon: PanelRight, onSelect: () => cb.onOpenDetails(id) },
      { type: "action", id: "focus", label: "Focus Branch", icon: Focus, onSelect: () => cb.onFocusBranch(id) },
    ];
    if (!cb.canEdit) return items;

    items.push(
      { type: "separator", id: "sep-sprout" },
      { type: "label", id: "lbl-sprout", label: "Sprout Child" },
      { type: "action", id: "sp-r", label: "Sprout Right", icon: Plus, onSelect: () => cb.onSprout(id, "right") },
      { type: "action", id: "sp-b", label: "Sprout Below", icon: Plus, onSelect: () => cb.onSprout(id, "bottom") },
      { type: "action", id: "sp-l", label: "Sprout Left", icon: Plus, onSelect: () => cb.onSprout(id, "left") },
      { type: "action", id: "sp-t", label: "Sprout Above", icon: Plus, onSelect: () => cb.onSprout(id, "top") },
      { type: "separator", id: "sep-status" },
      { type: "label", id: "lbl-status", label: "Status" },
      ...(["pending", "in_progress", "done", "skipped"] as NodeStatus[]).map((st) => ({
        type: "action" as const,
        id: `st-${st}`,
        label: st === "in_progress" ? "In Progress" : st[0].toUpperCase() + st.slice(1),
        icon: st === "done" ? Check : Minus,
        active: target.node.data.status === st,
        onSelect: () => cb.onSetStatus(id, st),
      })),
      { type: "separator", id: "sep-prio" },
      { type: "label", id: "lbl-prio", label: "Priority" },
      ...(["core", "alternative", "anytime"] as NodePriority[]).map((pr) => ({
        type: "action" as const,
        id: `pr-${pr}`,
        label: pr[0].toUpperCase() + pr.slice(1),
        icon: Sparkles,
        active: target.node.data.priority === pr,
        onSelect: () => cb.onSetPriority(id, pr),
      })),
      { type: "separator", id: "sep-style" },
      { type: "colors", id: "colors", current: target.node.data.color, onPick: (c) => cb.onSetColor(id, c) },
      { type: "action", id: "stamp", label: "Stamp Corner…", icon: StampIcon, onSelect: () => cb.onOpenStampPicker(id) },
      { type: "action", id: "dup", label: "Duplicate", icon: Copy, onSelect: () => cb.onDuplicateNode(id) },
      { type: "separator", id: "sep-del" },
      { type: "action", id: "del", label: "Delete Node", icon: Trash2, destructive: true, onSelect: () => cb.onDeleteNode(id) },
    );
    return items;
  }

  if (target.kind === "sticky") {
    const id = target.node.id;
    if (!cb.canEdit) return [{ type: "label", id: "lbl-ro", label: "Sticky Note (read-only)" }];
    return [
      { type: "label", id: "lbl-sticky", label: "Sticky Note" },
      { type: "colors", id: "colors", current: target.node.data.color, onPick: (c) => cb.onSetColor(id, c) },
      { type: "action", id: "pin", label: target.node.data.isPinnedStraight ? "Restore Tilt" : "Pin Straight", icon: Pin, onSelect: () => cb.onTogglePinStraight(id) },
      { type: "action", id: "promote", label: "Promote to Roadmap Node", icon: ArrowUpRight, onSelect: () => cb.onPromoteSticky(id) },
      { type: "action", id: "dup", label: "Duplicate", icon: Copy, onSelect: () => cb.onDuplicateNode(id) },
      { type: "separator", id: "sep-del" },
      { type: "action", id: "del", label: "Delete Sticky", icon: Trash2, destructive: true, onSelect: () => cb.onDeleteNode(id) },
    ];
  }

  if (target.kind === "artifact") {
    const id = target.node.id;
    if (!cb.canEdit) return [{ type: "label", id: "lbl-ro", label: "Read-only artifact" }];
    return [
      { type: "label", id: "lbl-art", label: target.node.data.title.slice(0, 26) },
      { type: "action", id: "pin", label: target.node.data.isPinnedStraight ? "Restore Tilt" : "Pin Straight", icon: Pin, onSelect: () => cb.onTogglePinStraight(id) },
      { type: "action", id: "dup", label: "Duplicate", icon: Copy, onSelect: () => cb.onDuplicateNode(id) },
      { type: "separator", id: "sep-del" },
      { type: "action", id: "del", label: "Delete", icon: Trash2, destructive: true, onSelect: () => cb.onDeleteNode(id) },
    ];
  }

  if (target.kind === "edge") {
    const id = target.edge.id;
    if (!cb.canEdit) return [{ type: "label", id: "lbl-ro", label: "Connection (read-only)" }];
    return [
      { type: "label", id: "lbl-edge", label: "Connection" },
      { type: "action", id: "style", label: target.edge.data?.style === "dotted" ? "Switch to Solid Line" : "Switch to Dotted Line", icon: Minus, onSelect: () => cb.onToggleEdgeStyle(id) },
      { type: "action", id: "rev", label: "Reverse Direction", icon: ArrowLeftRight, onSelect: () => cb.onReverseEdge(id) },
      { type: "action", id: "edit", label: "Edit Wire Label", icon: Pencil, onSelect: () => cb.onEditEdgeLabel(id) },
      { type: "separator", id: "sep-del" },
      { type: "action", id: "del", label: "Delete Connection", icon: Trash2, destructive: true, onSelect: () => cb.onDeleteEdge(id) },
    ];
  }

  // Empty canvas menu
  const items: PaperMenuItem[] = [];
  if (cb.canEdit) {
    items.push(
      { type: "label", id: "lbl-add", label: "Add Here" },
      { type: "action", id: "add-ms", label: "New Milestone Here", icon: Plus, onSelect: () => cb.onAddMilestoneAt(target.flowPos) },
      { type: "action", id: "add-st", label: "New Sticky Note Here", icon: StickyNote, onSelect: () => cb.onAddStickyAt(target.flowPos) },
      { type: "action", id: "add-sk", label: "New Sketch Card Here", icon: Palette, onSelect: () => cb.onAddSketchAt(target.flowPos) },
      { type: "action", id: "add-stk", label: "Drop Sticker Here…", icon: Shapes, onSelect: () => cb.onOpenStickerDropAt(target.flowPos) },
      { type: "separator", id: "sep-layout" },
      {
        type: "action",
        id: "tidy",
        label: cb.hasPreTidySnapshot ? "Untidy (Restore Positions)" : "Tidy Layout",
        icon: cb.hasPreTidySnapshot ? RotateCcw : LayoutGrid,
        onSelect: cb.onTidyOrUntidy,
      },
    );
  }
  items.push(
    { type: "action", id: "fit", label: "Fit View", icon: Maximize2, onSelect: cb.onFitView },
    { type: "action", id: "list", label: "Switch to List View", icon: List, onSelect: cb.onSwitchToList },
  );
  return items;
}

export { CANVAS_COLOR_META, CANVAS_NODE_COLORS };
