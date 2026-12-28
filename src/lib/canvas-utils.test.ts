import { describe, expect, it } from "vitest";
import {
  addNodeTaskWithSync,
  applyManualNodeStatusWithChecklist,
  deleteNodeTaskWithSync,
  syncNodeStatusFromChecklist,
  toggleNodeDoneWithChecklist,
  toggleNodeTaskWithSync,
} from "@/lib/checklist-sync";
import {
  CANVAS_COLOR_META,
  applyTidyWithSnapshot,
  autoTidyCanvasLayout,
  calculateCanvasProgress,
  canRedo,
  canUndo,
  createHistoryState,
  createSketchCardNode,
  createStickerNode,
  createStickyNode,
  getNodeKind,
  getOppositeHandle,
  hashStringToSeed,
  promoteStickyToNode,
  pushHistory,
  redoHistory,
  restoreUntidyPositions,
  sanitizeCanvasData,
  spawnNodeInDirection,
  undoHistory,
} from "./canvas-utils";
import { buildTemplateCanvasData } from "./roadmap-templates";
import { TEMPLATE_IDS } from "./roadmap-utils";
import {
  CANVAS_NODE_COLORS,
  MAX_SKETCH_POINTS_PER_STROKE,
  MAX_SKETCH_STROKES,
  canvasDataSchema,
  type CanvasData,
} from "./schemas/canvas";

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
          rotationDeg: 0,
          isPinnedStraight: false,
          stickerScale: 1,
        },
      },
    ],
    edges: [],
    meta: { preTidyPositions: null },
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
    expect(a).toBe(hashStringToSeed("e-root-child"));
    expect(a).toBeGreaterThan(0);
    expect(a).not.toBe(hashStringToSeed("e-root-other"));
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
    const right = spawnNodeInDirection(base, "root", "right", { nodeId: "n-right", edgeId: "e-right" })!;
    expect(right.newNode.position).toEqual({ x: 300, y: 0 });
    expect(right.newEdge.sourceHandle).toBe("right");
    expect(right.newEdge.targetHandle).toBe("left");

    const left = spawnNodeInDirection(base, "root", "left", { nodeId: "n-left", edgeId: "e-left" })!;
    expect(left.newNode.position).toEqual({ x: -300, y: 0 });

    const bottom = spawnNodeInDirection(base, "root", "bottom", { nodeId: "n-bottom", edgeId: "e-bottom" })!;
    expect(bottom.newNode.position).toEqual({ x: 0, y: 160 });
    expect(bottom.newNode.data.isMilestone).toBe(true);

    const top = spawnNodeInDirection(base, "root", "top", { nodeId: "n-top", edgeId: "e-top" })!;
    expect(top.newNode.position).toEqual({ x: 0, y: -160 });
  });

  it("nudges spawned nodes on collision and returns null for missing source", () => {
    const first = spawnNodeInDirection(makeBaseCanvas(), "root", "right", { nodeId: "n-1", edgeId: "e-1" })!;
    const second = spawnNodeInDirection(first.canvas, "root", "right", { nodeId: "n-2", edgeId: "e-2" })!;
    expect(second.newNode.position).toEqual({ x: 300, y: 120 });
    expect(spawnNodeInDirection(makeBaseCanvas(), "missing", "right")).toBeNull();
  });
});

describe("Tidy <-> Untidy snapshot restoration & artifact isolation", () => {
  it("snapshots roadmap nodes only, leaves stickies/stickers untouched, and preserves edits on Untidy", () => {
    const sticky = createStickyNode({ x: 777, y: 555 }, { id: "s1", text: "Keep me here" });
    const sticker = createStickerNode({ x: -500, y: 400 }, "hundred", { id: "st1" });
    const sketch = createSketchCardNode({ x: 520, y: -120 }, { id: "sk1" });

    const original: CanvasData = {
      nodes: [
        { ...makeBaseCanvas().nodes[0], id: "m1", position: { x: 123, y: 45 } },
        {
          ...makeBaseCanvas().nodes[0],
          id: "b1",
          position: { x: -240, y: 310 },
          data: { ...makeBaseCanvas().nodes[0].data, isMilestone: false, kind: "branch", title: "Original Branch" },
        },
        sticky,
        sticker,
        sketch,
      ],
      edges: [
        { id: "e1", source: "m1", target: "b1", sourceHandle: "left", targetHandle: "right", type: "sketch", data: { style: "solid" } },
      ],
      meta: { preTidyPositions: null },
    };

    const tidied = applyTidyWithSnapshot(original);
    expect(tidied.meta.preTidyPositions).toEqual({
      m1: { x: 123, y: 45 },
      b1: { x: -240, y: 310 },
    });
    expect(tidied.nodes.find((n) => n.id === "m1")?.position).toEqual({ x: 0, y: 0 });
    // Free-placed artifacts never move during Tidy!
    expect(tidied.nodes.find((n) => n.id === "s1")?.position).toEqual({ x: 777, y: 555 });
    expect(tidied.nodes.find((n) => n.id === "st1")?.position).toEqual({ x: -500, y: 400 });
    expect(tidied.nodes.find((n) => n.id === "sk1")?.position).toEqual({ x: 520, y: -120 });

    // Edit b1 title/status/notes AND add a brand-new node while tidied
    const editedAndExpanded: CanvasData = {
      ...tidied,
      nodes: [
        ...tidied.nodes.map((n) =>
          n.id === "b1"
            ? { ...n, data: { ...n.data, title: "Updated Title", status: "done" as const, notesMd: "Saved notes" } }
            : n,
        ),
        createStickyNode({ x: 90, y: 90 }, { id: "s-new", text: "Added after tidy" }),
      ],
    };

    const restored = restoreUntidyPositions(editedAndExpanded);
    expect(restored.meta.preTidyPositions).toBeNull();
    expect(restored.nodes.find((n) => n.id === "m1")?.position).toEqual({ x: 123, y: 45 });
    expect(restored.nodes.find((n) => n.id === "b1")?.position).toEqual({ x: -240, y: 310 });
    // Edits and newly added nodes MUST be preserved!
    expect(restored.nodes.find((n) => n.id === "b1")?.data.title).toBe("Updated Title");
    expect(restored.nodes.find((n) => n.id === "b1")?.data.status).toBe("done");
    expect(restored.nodes.find((n) => n.id === "b1")?.data.notesMd).toBe("Saved notes");
    expect(restored.nodes.find((n) => n.id === "s-new")).toBeDefined();
  });

  it("handles autoTidyCanvasLayout on empty/single canvases", () => {
    expect(autoTidyCanvasLayout({ nodes: [], edges: [], meta: { preTidyPositions: null } }).nodes).toEqual([]);
    const single = autoTidyCanvasLayout(makeBaseCanvas());
    expect(single.nodes[0].position).toEqual({ x: 0, y: 0 });
  });
});

describe("promoteStickyToNode", () => {
  it("converts multiline stickyNote into a tracked node keeping ID, position, and color", () => {
    const sticky = createStickyNode({ x: 150, y: 220 }, { id: "s-promo", text: "Learn SQL\nRead Postgres indexing\nPractice RLS", color: "mint" });
    const canvas: CanvasData = { nodes: [sticky], edges: [], meta: { preTidyPositions: null } };

    const promoted = promoteStickyToNode(canvas, "s-promo", "milestone");
    const node = promoted.nodes[0];

    expect(node.id).toBe("s-promo");
    expect(node.position).toEqual({ x: 150, y: 220 });
    expect(getNodeKind(node)).toBe("milestone");
    expect(node.data.isMilestone).toBe(true);
    expect(node.data.title).toBe("Learn SQL");
    expect(node.data.notesMd).toContain("Read Postgres indexing");
    expect(node.data.color).toBe("mint");
    expect(node.data.rotationDeg).toBe(0);
    expect(node.data.isPinnedStraight).toBe(true);
  });
});

describe("undo / redo history helpers", () => {
  it("pushes, undoes, redoes, caps past length, and clears future on branch edit", () => {
    let state = createHistoryState("v0");
    expect(canUndo(state)).toBe(false);
    expect(canRedo(state)).toBe(false);
    state = pushHistory(pushHistory(state, "v1"), "v2");
    state = undoHistory(state);
    expect(state.present).toBe("v1");
    expect(canRedo(state)).toBe(true);
    state = redoHistory(state);
    expect(state.present).toBe("v2");
    state = pushHistory(undoHistory(state), "v1-branch");
    expect(canRedo(state)).toBe(false);

    let capped = createHistoryState(0);
    for (let i = 1; i <= 60; i += 1) capped = pushHistory(capped, i, 50);
    expect(capped.past).toHaveLength(50);
  });
});

describe("calculateCanvasProgress (excludes paper artifacts)", () => {
  it("counts only milestone and branch nodes, excluding stickies, sketches, and stickers", () => {
    const progress = calculateCanvasProgress([
      { data: { ...makeBaseCanvas().nodes[0].data, kind: "milestone", status: "done" } },
      { data: { ...makeBaseCanvas().nodes[0].data, kind: "branch", status: "in_progress" } },
      { data: { ...makeBaseCanvas().nodes[0].data, kind: "milestone", status: "skipped" } },
      createStickyNode({ x: 0, y: 0 }),
      createStickerNode({ x: 0, y: 0 }, "hundred"),
      createSketchCardNode({ x: 0, y: 0 }),
    ]);

    expect(progress.total).toBe(3);
    expect(progress.done).toBe(1);
    expect(progress.counted).toBe(2);
    expect(progress.percent).toBe(50);
  });
});

describe("buildTemplateCanvasData & legacy compatibility", () => {
  it("builds valid non-overlapping CanvasData for all starter templates", () => {
    for (const templateId of TEMPLATE_IDS) {
      const canvas = buildTemplateCanvasData(templateId);
      expect(canvasDataSchema.safeParse(canvas).success).toBe(true);
      const ids = new Set(canvas.nodes.map((n) => n.id));
      for (const edge of canvas.edges) {
        expect(ids.has(edge.source)).toBe(true);
        expect(ids.has(edge.target)).toBe(true);
      }
    }
  });

  it("parses legacy Internship-style payloads with zero new v3 fields", () => {
    const legacy = {
      nodes: [
        {
          id: "6e15a968-c554-48ef-bf50-0442df4a711f",
          type: "sketch",
          position: { x: 0, y: 0 },
          data: { title: "Internship Prep", status: "done", priority: "core", color: "cream", dueDate: "2027-02-22", notesMd: "", tasks: [], links: [], isMilestone: true },
        },
      ],
      edges: [],
    };
    const parsed = canvasDataSchema.safeParse(legacy);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.meta.preTidyPositions).toBeNull();
      expect(parsed.data.nodes[0].data.rotationDeg).toBe(0);
      expect(parsed.data.nodes[0].data.isPinnedStraight).toBe(false);
    }
  });

  it("rejects sketch cards exceeding stroke or point limits", () => {
    const tooManyStrokes = Array.from({ length: MAX_SKETCH_STROKES + 1 }, () => ({
      color: "var(--ll-ink)",
      width: 2,
      points: [[0, 0]],
    }));
    expect(
      canvasDataSchema.safeParse({
        nodes: [{ id: "sk", position: { x: 0, y: 0 }, data: { title: "Too big", kind: "sketchCard", sketch: { viewWidth: 260, viewHeight: 160, strokes: tooManyStrokes } } }],
        edges: [],
      }).success,
    ).toBe(false);

    const tooManyPoints = Array.from({ length: MAX_SKETCH_POINTS_PER_STROKE + 1 }, (_, i) => [i, i]);
    expect(
      canvasDataSchema.safeParse({
        nodes: [{ id: "sk", position: { x: 0, y: 0 }, data: { title: "Too dense", kind: "sketchCard", sketch: { viewWidth: 260, viewHeight: 160, strokes: [{ color: "var(--ll-ink)", width: 2, points: tooManyPoints }] } } }],
        edges: [],
      }).success,
    ).toBe(false);
  });
});

describe("sanitizeCanvasData", () => {
  it("repairs malformed positions, unknown types, invalid art keys, and preserves valid meta", () => {
    const cleaned = sanitizeCanvasData({
      nodes: [
        { id: "a", type: "unknown", position: { x: "120", y: Number.NaN }, data: { title: "A", stickerKey: "bad key!!", kind: "stickyNote", rotationDeg: 99 } },
        { id: "b", position: null, data: { title: "B", links: [{ title: "Bad", url: "javascript:alert(1)" }], stampKey: "stamp-approved" } },
      ],
      edges: [
        { id: "e1", source: "a", target: "b", data: { style: "dotted", label: "next" } },
        { id: "e-bad", source: "a", target: "missing" },
      ],
      meta: { preTidyPositions: { a: { x: "10", y: 20 }, bad: { x: Number.NaN, y: 0 } } },
    });

    expect(cleaned.nodes[0].type).toBe("sketch");
    expect(cleaned.nodes[0].position).toEqual({ x: 120, y: 0 });
    expect(cleaned.nodes[0].data.stickerKey).toBeUndefined();
    expect(cleaned.nodes[0].data.rotationDeg).toBe(45);
    expect(cleaned.nodes[1].data.links).toEqual([]);
    expect(cleaned.nodes[1].data.stampKey).toBe("stamp-approved");
    expect(cleaned.edges).toHaveLength(1);
    expect(cleaned.edges[0].data.label).toBe("next");
    expect(cleaned.meta.preTidyPositions).toEqual({ a: { x: 10, y: 20 } });
  });
});

describe("bi-directional checklist <-> status sync", () => {
  const makeTasks = (doneFlags: boolean[]) =>
    doneFlags.map((isCompleted, i) => ({
      id: `t${i + 1}`,
      title: `Task ${i + 1}`,
      isCompleted,
    }));

  it("derives status across 0/5 -> 1/5 -> 5/5 -> 4/5 -> 0/5 transitions", () => {
    expect(syncNodeStatusFromChecklist(makeTasks([false, false, false]), "pending")).toBe("pending");
    expect(syncNodeStatusFromChecklist(makeTasks([true, false, false]), "pending")).toBe("in_progress");
    expect(syncNodeStatusFromChecklist(makeTasks([true, true, true]), "in_progress")).toBe("done");
    expect(syncNodeStatusFromChecklist(makeTasks([true, true, false]), "done")).toBe("in_progress");
    expect(syncNodeStatusFromChecklist(makeTasks([false, false]), "in_progress")).toBe("pending");
    // Preserves manual skipped status when 0 tasks are checked
    expect(syncNodeStatusFromChecklist(makeTasks([false, false]), "skipped")).toBe("skipped");
    // Empty checklist keeps manual status unchanged
    expect(syncNodeStatusFromChecklist([], "done")).toBe("done");
  });

  it("toggles single sub-task and updates node status", () => {
    const start = { status: "pending" as const, tasks: makeTasks([false, false]) };
    const afterFirst = toggleNodeTaskWithSync(start, "t1");
    expect(afterFirst.status).toBe("in_progress");
    expect(afterFirst.tasks?.[0].isCompleted).toBe(true);

    const afterSecond = toggleNodeTaskWithSync(
      { status: afterFirst.status!, tasks: afterFirst.tasks! },
      "t2",
    );
    expect(afterSecond.status).toBe("done");

    const afterUncheck = toggleNodeTaskWithSync(
      { status: afterSecond.status!, tasks: afterSecond.tasks! },
      "t1",
    );
    expect(afterUncheck.status).toBe("in_progress");
  });

  it("demotes done node when adding an unchecked task", () => {
    const doneNode = { status: "done" as const, tasks: makeTasks([true, true]) };
    const patch = addNodeTaskWithSync(doneNode, {
      id: "t3",
      title: "Extra step",
      isCompleted: false,
    });
    expect(patch.status).toBe("in_progress");
    expect(patch.tasks).toHaveLength(3);
  });

  it("promotes to done when deleting last unchecked task and preserves status when deleting all", () => {
    const almostDone = { status: "in_progress" as const, tasks: makeTasks([true, true, false]) };
    const promoted = deleteNodeTaskWithSync(almostDone, "t3");
    expect(promoted.status).toBe("done");
    expect(promoted.tasks).toHaveLength(2);

    const singleDone = { status: "done" as const, tasks: makeTasks([true]) };
    const emptied = deleteNodeTaskWithSync(singleDone, "t1");
    expect(emptied.status).toBe("done");
    expect(emptied.tasks).toHaveLength(0);
  });

  it("syncs manual status circle toggle done <-> pending with all sub-tasks", () => {
    const pending = { status: "pending" as const, tasks: makeTasks([true, false]) };
    const markedDone = toggleNodeDoneWithChecklist(pending);
    expect(markedDone.status).toBe("done");
    expect(markedDone.tasks?.every((t) => t.isCompleted)).toBe(true);

    const markedPending = toggleNodeDoneWithChecklist({
      status: "done",
      tasks: markedDone.tasks!,
    });
    expect(markedPending.status).toBe("pending");
    expect(markedPending.tasks?.every((t) => !t.isCompleted)).toBe(true);

    const manualWip = applyManualNodeStatusWithChecklist(pending, "in_progress");
    expect(manualWip.status).toBe("in_progress");
    expect(manualWip.tasks).toBeUndefined();
  });
});
