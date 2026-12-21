"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { quickToggleNodeStatusAction } from "@/lib/actions/nodes";
import type {
  RoadmapDetailData,
  RoadmapNodeItem,
} from "@/lib/dal/roadmaps";
import type { BranchSide, NodeStatus } from "@/lib/roadmap-utils";
import { Button } from "@/components/ui/button";
import {
  AddNodeDialog,
  type AddNodeTarget,
} from "@/components/roadmap/AddNodeDialog";
import { NodeDetailDrawer } from "@/components/roadmap/NodeDetailDrawer";
import { RoadmapCanvas } from "@/components/roadmap/RoadmapCanvas";
import { ShareCollaborateDialog } from "@/components/roadmap/ShareCollaborateDialog";

interface RoadmapEditorShellProps {
  data: RoadmapDetailData;
  todayIso: string;
  appUrl: string;
}

export function RoadmapEditorShell({
  data,
  todayIso,
  appUrl,
}: RoadmapEditorShellProps) {
  const router = useRouter();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [pendingSwitchId, setPendingSwitchId] = useState<string | null>(null);
  const [drawerDirty, setDrawerDirty] = useState(false);
  const [addTarget, setAddTarget] = useState<AddNodeTarget | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [togglingNodeId, setTogglingNodeId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [, startToggle] = useTransition();

  const canEdit = data.role === "owner" || data.role === "editor";
  const canShare = data.role === "owner";

  const selectedNode =
    data.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const selectedTasks = selectedNode
    ? data.tasks.filter((task) => task.node_id === selectedNode.id)
    : [];
  const selectedLinks = selectedNode
    ? data.links.filter((link) => link.node_id === selectedNode.id)
    : [];

  function handleSelectNode(nodeId: string) {
    if (nodeId === selectedNodeId) return;
    if (drawerDirty) {
      setPendingSwitchId(nodeId);
      return;
    }
    setSelectedNodeId(nodeId);
  }

  function handleQuickToggleStatus(
    node: RoadmapNodeItem,
    nextStatus: NodeStatus,
  ) {
    setBannerError(null);
    setTogglingNodeId(node.id);
    startToggle(async () => {
      const result = await quickToggleNodeStatusAction({
        nodeId: node.id,
        roadmapId: data.roadmap.id,
        status: nextStatus,
        expectedVersion: node.version,
      });
      setTogglingNodeId(null);
      if (!result.ok) {
        setBannerError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleOpenAddNode(
    parentId: string | null,
    branchSide: BranchSide,
    parentTitle?: string,
  ) {
    setAddTarget({ parentId, branchSide, parentTitle });
  }

  return (
    <div className="flex flex-1 flex-col">
      {(bannerError || pendingSwitchId) && (
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 pt-4 sm:px-6">
          {bannerError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
            >
              <span>{bannerError}</span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setBannerError(null);
                    router.refresh();
                  }}
                >
                  Reload
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setBannerError(null)}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          )}

          {pendingSwitchId && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-progress-border bg-status-progress px-4 py-2.5 text-xs text-status-progress-fg"
            >
              <span className="font-medium">
                You have unsaved node edits. Discard them to switch nodes?
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPendingSwitchId(null)}
                >
                  Keep Editing
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    const nextId = pendingSwitchId;
                    setPendingSwitchId(null);
                    setDrawerDirty(false);
                    setSelectedNodeId(nextId);
                  }}
                >
                  Discard &amp; Switch
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <RoadmapCanvas
        roadmap={data.roadmap}
        nodes={data.nodes}
        tasks={data.tasks}
        links={data.links}
        todayIso={todayIso}
        selectedNodeId={selectedNodeId}
        canEdit={canEdit}
        canShare={canShare}
        togglingNodeId={togglingNodeId}
        onSelectNode={handleSelectNode}
        onQuickToggleStatus={canEdit ? handleQuickToggleStatus : undefined}
        onOpenAddNode={canEdit ? handleOpenAddNode : undefined}
        onOpenShare={canShare ? () => setShareOpen(true) : undefined}
      />

      <AddNodeDialog
        roadmapId={data.roadmap.id}
        target={addTarget}
        onClose={() => setAddTarget(null)}
        onCreated={() => {
          router.refresh();
        }}
      />

      <NodeDetailDrawer
        key={selectedNode ? `${selectedNode.id}:${selectedNode.version}` : "none"}
        roadmapId={data.roadmap.id}
        node={selectedNode}
        tasks={selectedTasks}
        links={selectedLinks}
        canEdit={canEdit}
        onClose={() => {
          setDrawerDirty(false);
          setSelectedNodeId(null);
        }}
        onDirtyChange={setDrawerDirty}
        onMutated={() => router.refresh()}
      />

      {canShare && (
        <ShareCollaborateDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          roadmap={data.roadmap}
          members={data.members}
          invites={data.invites}
          appUrl={appUrl}
          onMutated={() => router.refresh()}
        />
      )}
    </div>
  );
}
