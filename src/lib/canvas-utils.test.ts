import { describe, expect, it } from "vitest";
import {
  CANVAS_COLOR_META,
  autoTidyCanvasLayout,
  calculateCanvasProgress,
  canRedo,
  canUndo,
  createHistoryState,
  getOppositeHandle,
  hashStringToSeed,
  pushHistory,
  redoHistory,
  sanitizeCanvasData,
  spawnNodeInDirection,
  undoHistory,
} from "./canvas-utils";
import { buildTemplateCanvasData } from "./roadmap-templates";
import { TEMPLATE_IDS } from "./roadmap-utils";
import { CANVAS_NODE_COLORS, canvasDataSchema, type CanvasData } from "./schemas/canvas";

function makeBaseCanvas(): CanvasData {
  return {
    nodes: [
      {
        id: "root",
        type: "sketch",
        position: { x: 0, y: 0 },
        data: {
          title: "Start",
          status: "pending",
          priority: "core",
          color: "cream",
          dueDate: null,
          notesMd: "",
          tasks: [],
          links: [],
          isMilestone: true,
        },
      },
    ],
    edges: [],
  };
}

describe("canvas palette & seed helpers", () => {
  it("defines semantic CSS metadata for every pastel node color", () => {
    for (const color of CANVAS_NODE_COLORS) {
      expect(CANVAS_COLOR_META[color].bgClass).toMatch(/^bg-sketch-/);
      expect(CANVAS_COLOR_META[color].textClass).toMatch(/^text-sketch-/);
      expect(CANVAS_COLOR_META[color].borderClass).toMatch(/^border-sketch-/);
    }
  });

  it("produces deterministic positive seeds for roughjs", () => {
    const a = hashStringToSeed("e-root-child");
    const b = hashStringToSeed("e-root-child");
    const c = hashStringToSeed("e-root-other");

    expect(a).toBe(b);
    expect(a).toBeGreaterThan(0);
    expect(c).toBeGreaterThan(0);
    expect(a).not.toBe(c);
  });

  it("maps opposite handles accurately", () => {
    expect(getOppositeHandle("top")).toBe("bottom");
    expect(getOppositeHandle("bottom")).toBe("top");
    expect(getOppositeHandle("left")).toBe("right");
    expect(getOppositeHandle("right")).toBe("left");
  });
});

describe("spawnNodeInDirection", () => {
  it("spawns connected nodes in all 4 directions with matching handles", () => {
    const base = makeBaseCanvas();

    const right = spawnNodeInDirection(base, "root", "right", {
      nodeId: "n-right",
      edgeId: "e-right",
    })!;
    expect(right.newNode.position).toEqual({ x: 300, y: 0 });
    expect(right.newEdge.sourceHandle).toBe("right");
    expect(right.newEdge.targetHandle).toBe("left");

    const left = spawnNodeInDirection(base, "root", "left", {
      nodeId: "n-left",
      edgeId: "e-left",
    })!;
    expect(left.newNode.position).toEqual({ x: -300, y: 0 });
    expect(left.newEdge.sourceHandle).toBe("left");
    expect(left.newEdge.targetHandle).toBe("right");

    const bottom = spawnNodeInDirection(base, "root", "bottom", {
      nodeId: "n-bottom",
      edgeId: "e-bottom",
    })!;
    expect(bottom.newNode.position).toEqual({ x: 0, y: 160 });
    expect(bottom.newEdge.sourceHandle).toBe("bottom");
    expect(bottom.newEdge.targetHandle).toBe("top");
    expect(bottom.newNode.data.isMilestone).toBe(true);

    const top = spawnNodeInDirection(base, "root", "top", {
      nodeId: "n-top",
      edgeId: "e-top",
    })!;
    expect(top.newNode.position).toEqual({ x: 0, y: -160 });
    expect(top.newEdge.sourceHandle).toBe("top");
    expect(top.newEdge.targetHandle).toBe("bottom");
  });

  it("nudges spawned nodes when a collision exists at the target slot", () => {
    const first = spawnNodeInDirection(makeBaseCanvas(), "root", "right", {
      nodeId: "n-1",
      edgeId: "e-1",
    })!;
    const second = spawnNodeInDirection(first.canvas, "root", "right", {
      nodeId: "n-2",
      edgeId: "e-2",
    })!;

    expect(second.newNode.position.x).toBe(300);
    expect(second.newNode.position.y).toBe(120);
  });

  it("returns null when source node does not exist", () => {
    expect(spawnNodeInDirection(makeBaseCanvas(), "missing", "right")).toBeNull();
  });
});

describe("autoTidyCanvasLayout", () => {
  it("handles empty and single-node canvases safely", () => {
    expect(autoTidyCanvasLayout({ nodes: [], edges: [] })).toEqual({
      nodes: [],
      edges: [],
    });

    const single = autoTidyCanvasLayout({
      nodes: [{ ...makeBaseCanvas().nodes[0], position: { x: 420, y: -90 } }],
      edges: [],
    });
    expect(single.nodes[0].position).toEqual({ x: 0, y: 0 });
  });

  it("arranges milestones on center spine and branches cleanly without overlaps", () => {
    const messy: CanvasData = {
      nodes: [
        { ...makeBaseCanvas().nodes[0], id: "m1", position: { x: 50, y: 10 } },
        {
          ...makeBaseCanvas().nodes[0],
          id: "m2",
          position: { x: -40, y: 400 },
        },
        {
          ...makeBaseCanvas().nodes[0],
          id: "b-left",
          position: { x: -10, y: 15 },
          data: { ...makeBaseCanvas().nodes[0].data, isMilestone: false },
        },
        {
          ...makeBaseCanvas().nodes[0],
          id: "b-right",
          position: { x: 10, y: 15 },
          data: { ...makeBaseCanvas().nodes[0].data, isMilestone: false },
        },
        {
          ...makeBaseCanvas().nodes[0],
          id: "detached",
          position: { x: 5, y: 5 },
          data: { ...makeBaseCanvas().nodes[0].data, isMilestone: false },
        },
      ],
      edges: [
        {
          id: "e1",
          source: "m1",
          target: "m2",
          sourceHandle: "bottom",
          targetHandle: "top",
          type: "sketch",
          data: { style: "solid" },
        },
        {
          id: "e2",
          source: "m1",
          target: "b-left",
          sourceHandle: "left",
          targetHandle: "right",
          type: "sketch",
          data: { style: "dotted" },
        },
        {
          id: "e3",
          source: "m1",
          target: "b-right",
          sourceHandle: "right",
          targetHandle: "left",
          type: "sketch",
          data: { style: "solid" },
        },
      ],
    };

    const tidied = autoTidyCanvasLayout(messy);
    const byId = new Map(tidied.nodes.map((n) => [n.id, n.position]));

    expect(byId.get("m1")).toEqual({ x: 0, y: 0 });
    expect(byId.get("m2")).toEqual({ x: 0, y: 190 });
    expect(byId.get("b-left")?.x).toBeLessThan(0);
    expect(byId.get("b-right")?.x).toBeGreaterThan(0);
    expect(byId.get("detached")?.y).toBeGreaterThan(190);
  });
});

describe("undo / redo history helpers", () => {
  it("pushes, undoes, redoes, and clears future on branch edit", () => {
    let state = createHistoryState("v0");
    expect(canUndo(state)).toBe(false);
    expect(canRedo(state)).toBe(false);

    state = pushHistory(state, "v1");
    state = pushHistory(state, "v2");
    expect(state.present).toBe("v2");
    expect(canUndo(state)).toBe(true);

    state = undoHistory(state);
    expect(state.present).toBe("v1");
    expect(canRedo(state)).toBe(true);

    state = redoHistory(state);
    expect(state.present).toBe("v2");

    state = undoHistory(state);
    state = pushHistory(state, "v1-branch");
    expect(state.present).toBe("v1-branch");
    expect(canRedo(state)).toBe(false);
  });

  it("caps past history stack length", () => {
    let state = createHistoryState(0);
    for (let i = 1; i <= 60; i += 1) {
      state = pushHistory(state, i, 50);
    }
    expect(state.past).toHaveLength(50);
    expect(state.past[0]).toBe(10);
    expect(state.present).toBe(60);
  });
});

describe("calculateCanvasProgress", () => {
  it("calculates completion percent excluding skipped nodes", () => {
    const progress = calculateCanvasProgress([
      { data: { status: "done" } },
      { data: { status: "in_progress" } },
      { data: { status: "skipped" } },
    ]);

    expect(progress.done).toBe(1);
    expect(progress.counted).toBe(2);
    expect(progress.percent).toBe(50);
  });
});

describe("buildTemplateCanvasData", () => {
  it("builds valid, non-overlapping CanvasData for all starter templates", () => {
    for (const templateId of TEMPLATE_IDS) {
      const canvas = buildTemplateCanvasData(templateId);
      const parsed = canvasDataSchema.safeParse(canvas);
      expect(parsed.success).toBe(true);

      const nodeIds = new Set(canvas.nodes.map((n) => n.id));
      expect(nodeIds.size).toBe(canvas.nodes.length);

      for (const edge of canvas.edges) {
        expect(nodeIds.has(edge.source)).toBe(true);
        expect(nodeIds.has(edge.target)).toBe(true);
      }

      // Check zero exact position collisions
      const coordKeys = new Set(
        canvas.nodes.map((n) => `${n.position.x}:${n.position.y}`),
      );
      expect(coordKeys.size).toBe(canvas.nodes.length);
    }

    expect(buildTemplateCanvasData("blank")).toEqual({ nodes: [], edges: [] });
    expect(buildTemplateCanvasData("backend-mini").nodes.length).toBeGreaterThan(0);
  });
});

describe("sanitizeCanvasData", () => {
  it("repairs malformed/missing positions, string coords, and unknown node types", () => {
    const cleaned = sanitizeCanvasData({
      nodes: [
        {
          id: "a",
          type: "legacy-unknown",
          position: { x: "120", y: Number.NaN },
          data: { title: "Node A", status: "bogus", color: "neon" },
        },
        {
          id: "b",
          position: null,
          data: { title: "Node B", links: [{ title: "Bad", url: "javascript:alert(1)" }] },
        },
      ],
      edges: [],
    });

    expect(cleaned.nodes).toHaveLength(2);
    expect(cleaned.nodes[0].type).toBe("sketch");
    expect(cleaned.nodes[0].position).toEqual({ x: 120, y: 0 });
    expect(cleaned.nodes[0].data.status).toBe("pending");
    expect(cleaned.nodes[0].data.color).toBe("cream");
    expect(cleaned.nodes[1].type).toBe("sketch");
    expect(cleaned.nodes[1].position).toEqual({ x: 320, y: 0 });
    expect(cleaned.nodes[1].data.links).toEqual([]);
  });

  it("drops broken/orphan edges and normalizes missing handles", () => {
    const cleaned = sanitizeCanvasData({
      nodes: [
        { id: "n1", position: { x: 0, y: 0 }, data: { title: "Milestone" } },
        { id: "n2", position: { x: 320, y: 0 }, data: { title: "Right Branch" } },
        { id: "n3", position: { x: 0, y: 200 }, data: { title: "Next Milestone" } },
      ],
      edges: [
        { id: "e-ok-h", source: "n1", target: "n2", sourceHandle: null, targetHandle: undefined },
        { id: "e-ok-v", source: "n1", target: "n3", sourceHandle: "invalid" },
        { id: "e-orphan", source: "n1", target: "missing-id" },
        { id: "e-self", source: "n1", target: "n1" },
      ],
    });

    expect(cleaned.edges).toHaveLength(2);
    expect(cleaned.edges[0].sourceHandle).toBe("right");
    expect(cleaned.edges[0].targetHandle).toBe("left");
    expect(cleaned.edges[1].sourceHandle).toBe("bottom");
    expect(cleaned.edges[1].targetHandle).toBe("top");
  });

  it("returns empty canvas for non-object payloads", () => {
    expect(sanitizeCanvasData(null)).toEqual({ nodes: [], edges: [] });
    expect(sanitizeCanvasData("corrupt")).toEqual({ nodes: [], edges: [] });
  });
});
