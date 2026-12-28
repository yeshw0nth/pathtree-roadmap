import { describe, expect, it } from "vitest";
import {
  getCursorColorSlot,
  getInitials,
  getShortDisplayName,
  mergeRemoteCanvas,
  shouldIgnoreBroadcastPing,
} from "@/lib/canvas-sync";
import type { CanvasData, CanvasNode } from "@/lib/schemas/canvas";

function makeNode(id: string, title: string, x = 0, y = 0, status: "pending" | "done" = "pending"): CanvasNode {
  return {
    id,
    type: "sketch",
    position: { x, y },
    data: {
      title,
      status,
      priority: "core",
      color: "cream",
      dueDate: null,
      notesMd: "",
      tasks: [],
      links: [],
      isMilestone: true,
      kind: "milestone",
      rotationDeg: 0,
      isPinnedStraight: false,
      stickerScale: 1,
    },
  };
}

describe("canvas-sync", () => {
  it("adopts remote snapshot cleanly when local state is idle", () => {
    const local: CanvasData = {
      nodes: [makeNode("n1", "Old Title")],
      edges: [],
      meta: { preTidyPositions: null },
    };
    const remote: CanvasData = {
      nodes: [makeNode("n1", "New Title"), makeNode("n2", "Added by Alex", 300, 0)],
      edges: [],
      meta: { preTidyPositions: null },
    };

    const res = mergeRemoteCanvas(local, remote, { isLocalDirty: false, activeNodeId: null });
    expect(res.mode).toBe("applied");
    expect(res.changedCount).toBe(2);
    expect(res.merged.nodes).toHaveLength(2);
    expect(res.merged.nodes[0].data.title).toBe("New Title");
  });

  it("merges disjoint concurrent edits seamlessly without overwriting active node", () => {
    const baseline: CanvasData = {
      nodes: [makeNode("a", "Node A"), makeNode("b", "Node B", 300, 0)],
      edges: [],
      meta: { preTidyPositions: null },
    };
    const local: CanvasData = {
      nodes: [makeNode("a", "Node A (local typing)"), makeNode("b", "Node B", 300, 0)],
      edges: [],
      meta: { preTidyPositions: null },
    };
    const remote: CanvasData = {
      nodes: [
        makeNode("a", "Node A"),
        makeNode("b", "Node B", 300, 0, "done"),
        makeNode("st1", "Teammate Sticky", 120, 200),
      ],
      edges: [],
      meta: { preTidyPositions: null },
    };

    const res = mergeRemoteCanvas(local, remote, {
      isLocalDirty: true,
      activeNodeId: "a",
      baseline,
    });
    expect(res.mode).toBe("merged");
    expect(res.merged.nodes.find((n) => n.id === "a")?.data.title).toBe("Node A (local typing)");
    expect(res.merged.nodes.find((n) => n.id === "b")?.data.status).toBe("done");
    expect(res.merged.nodes.some((n) => n.id === "st1")).toBe(true);
  });

  it("queues a conflict when the exact same active node changed remotely", () => {
    const baseline: CanvasData = {
      nodes: [makeNode("a", "Original")],
      edges: [],
      meta: { preTidyPositions: null },
    };
    const local: CanvasData = {
      nodes: [makeNode("a", "Local Edit")],
      edges: [],
      meta: { preTidyPositions: null },
    };
    const remote: CanvasData = {
      nodes: [makeNode("a", "Remote Edit")],
      edges: [],
      meta: { preTidyPositions: null },
    };

    const res = mergeRemoteCanvas(local, remote, {
      isLocalDirty: true,
      activeNodeId: "a",
      baseline,
    });
    expect(res.mode).toBe("conflict");
    expect(res.merged.nodes[0].data.title).toBe("Local Edit");
  });

  it("ignores self-echoes and stale timestamps cleanly", () => {
    expect(
      shouldIgnoreBroadcastPing({
        editedBy: "user-1",
        currentUserId: "user-1",
        updatedAt: "2026-12-28T12:00:00Z",
        lastKnownUpdatedAt: "2026-12-28T11:59:00Z",
      }),
    ).toBe(true);

    expect(
      shouldIgnoreBroadcastPing({
        editedBy: "user-2",
        currentUserId: "user-1",
        updatedAt: "2026-12-28T11:58:00Z",
        lastKnownUpdatedAt: "2026-12-28T11:59:00Z",
      }),
    ).toBe(true);

    expect(
      shouldIgnoreBroadcastPing({
        editedBy: "user-2",
        currentUserId: "user-1",
        updatedAt: "2026-12-28T12:00:00Z",
        lastKnownUpdatedAt: "2026-12-28T11:59:00Z",
      }),
    ).toBe(false);
  });

  it("shortens emails and deterministically assigns cursor color slots", () => {
    expect(getShortDisplayName("alex.smith@example.com")).toBe("Alex");
    expect(getShortDisplayName("priya_dev+work@domain.co")).toBe("Priya");
    expect(getShortDisplayName("")).toBe("Teammate");
    expect(getInitials("Alex")).toBe("AL");
    expect(getCursorColorSlot("user-abc")).toBe(getCursorColorSlot("user-abc"));
    expect(getCursorColorSlot("user-abc")).toBeGreaterThanOrEqual(0);
    expect(getCursorColorSlot("user-abc")).toBeLessThan(5);
  });
});
