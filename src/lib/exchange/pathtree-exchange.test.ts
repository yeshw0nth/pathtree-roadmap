import { describe, expect, it } from "vitest";
import { calculateCanvasProgress, getNodeKind } from "@/lib/canvas-utils";
import {
  buildConvertNotesPrompt,
  buildGenerateRoadmapPrompt,
  buildReviewRoadmapPrompt,
  compilePathtreeToCanvas,
  exportFullPathtreeJson,
  exportPathtreeMarkdown,
  exportSlimPathtreeJson,
  extractPathtreeInput,
  MAX_EXCHANGE_EDGES,
  MAX_EXCHANGE_NODES,
  smartMergePathtreeCanvas,
} from "@/lib/exchange";
import { CANVAS_HANDLE_IDS, type CanvasData } from "@/lib/schemas/canvas";

describe("pathtree/v1 exchange engine", () => {
  it("extracts valid pathtree/v1 JSON from noisy AI prose and fenced blocks", () => {
    const noisy = `Sure! Here is your custom roadmap:

\`\`\`json
{
  "format": "pathtree/v1",
  "title": "TypeScript Sprint",
  "timeframe": "monthly",
  "nodes": [
    {
      "id": "ts-basics",
      "kind": "milestone",
      "title": "TypeScript Basics",
      "color": "blue",
      "priority": "required",
      "status": "wip",
      "stamp": "urgent",
      "tasks": [
        "Learn union types",
        { "text": "Enable strict mode", "done": true }
      ],
      "links": [{ "title": "TS Handbook", "url": "typescriptlang.org/docs" }]
    },
    {
      "id": "generics",
      "kind": "branch",
      "parent": "ts-basics",
      "side": "left",
      "title": "Generics deep dive",
      "priority": "optional"
    },
    {
      "id": "tip-1",
      "kind": "sticky",
      "near": "ts-basics",
      "text": "Prefer unknown over any\\nNarrow types safely."
    }
  ]
}
\`\`\`

Let me know if you want extra practice tasks!`;

    const extracted = extractPathtreeInput(noisy);
    expect(extracted.ok).toBe(true);
    if (!extracted.ok) return;
    expect(extracted.source).toBe("json");
    expect(extracted.doc.title).toBe("TypeScript Sprint");
    expect(extracted.doc.nodes[0].color).toBe("sky");
    expect(extracted.doc.nodes[0].priority).toBe("core");
    expect(extracted.doc.nodes[0].status).toBe("in_progress");
    expect(extracted.doc.nodes[0].links[0].url).toBe("https://typescriptlang.org/docs");
    expect(extracted.doc.nodes[2].kind).toBe("stickyNote");
    expect(extracted.doc.nodes[2].title).toBe("Prefer unknown over any");
    expect(extracted.doc.nodes[2].notes).toBe("Narrow types safely.");
  });

  it("rejects empty input and malformed/invalid schema payloads", () => {
    expect(extractPathtreeInput("   ").ok).toBe(false);
    expect(extractPathtreeInput("just random unformatted words").ok).toBe(false);
    const bad = extractPathtreeInput(`{"format":"pathtree/v1","nodes":[{"kind":"invalid_kind","title":"Nope"}]}`);
    expect(bad.ok).toBe(false);
  });

  it("blocks unsafe URL schemes inside JSON imports", () => {
    const jsScheme = extractPathtreeInput(
      JSON.stringify({
        format: "pathtree/v1",
        nodes: [
          {
            id: "n1",
            title: "Evil Link",
            links: [{ title: "Click", url: "javascript:alert(1)" }],
          },
        ],
      }),
    );
    expect(jsScheme.ok).toBe(false);

    const dataScheme = extractPathtreeInput(
      JSON.stringify({
        format: "pathtree/v1",
        nodes: [
          {
            id: "n1",
            title: "Data Link",
            links: [{ title: "Data", url: "data:text/html,<script>alert(1)</script>" }],
          },
        ],
      }),
    );
    expect(dataScheme.ok).toBe(false);
  });

  it("parses nested Markdown outlines as fallback and warns on unsafe links", () => {
    const md = `# Backend Mini Path

## HTTP Fundamentals
- [x] Understand status codes
- [ ] Build a REST endpoint
- [MDN HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP)
- [Bad Link](javascript:alert(1))
> Tip: Test requests with curl first.

### GraphQL Overview
- [ ] Compare REST vs GraphQL
`;
    const extracted = extractPathtreeInput(md);
    expect(extracted.ok).toBe(true);
    if (!extracted.ok) return;
    expect(extracted.source).toBe("markdown");
    expect(extracted.doc.title).toBe("Backend Mini Path");
    expect(extracted.warnings.some((w) => w.includes("Bad Link"))).toBe(true);

    const compiled = compilePathtreeToCanvas(extracted.doc);
    expect(compiled.canvas.nodes.some((n) => getNodeKind(n) === "milestone")).toBe(true);
    expect(compiled.canvas.nodes.some((n) => getNodeKind(n) === "branch")).toBe(true);
    expect(compiled.canvas.nodes.some((n) => getNodeKind(n) === "stickyNote")).toBe(true);
    expect(compiled.canvas.edges.length).toBe(1);
  });

  it("auto-lays out non-overlapping spine/branch coordinates, valid handles, and excludes stickies from progress", () => {
    const extracted = extractPathtreeInput(
      JSON.stringify({
        format: "pathtree/v1",
        title: "Fullstack Plan",
        nodes: [
          { id: "m1", kind: "milestone", title: "Step 1", status: "done", stamp: "approved" },
          { id: "m2", kind: "milestone", title: "Step 2", status: "pending" },
          { id: "b1", kind: "branch", parent: "m1", side: "left", title: "Left Alt", priority: "alt" },
          { id: "b2", kind: "branch", parent: "m1", side: "right", title: "Right Lab" },
          { id: "st1", kind: "sticky", near: "m1", text: "Sticky reminder", status: "done" },
          { id: "stk1", kind: "sticker", near: "m2", sticker: "rocket" },
        ],
        edges: [{ from: "m1", to: "missing-node" }],
      }),
    );
    expect(extracted.ok).toBe(true);
    if (!extracted.ok) return;

    const { canvas, warnings } = compilePathtreeToCanvas(extracted.doc);
    expect(warnings.some((w) => w.includes("missing-node"))).toBe(true);

    const m1 = canvas.nodes.find((n) => n.id === "m1")!;
    const m2 = canvas.nodes.find((n) => n.id === "m2")!;
    const b1 = canvas.nodes.find((n) => n.id === "b1")!;
    const b2 = canvas.nodes.find((n) => n.id === "b2")!;
    const st1 = canvas.nodes.find((n) => n.id === "st1")!;
    const stk1 = canvas.nodes.find((n) => n.id === "stk1")!;

    expect(m1.position.x).toBe(0);
    expect(m2.position.y).toBeGreaterThan(m1.position.y);
    expect(b1.position.x).toBeLessThan(m1.position.x);
    expect(b2.position.x).toBeGreaterThan(m1.position.x);
    expect(m1.data.stampKey).toBe("stamp-approved");
    expect(stk1.data.stickerKey).toBe("rocket");
    expect(Math.abs(st1.data.rotationDeg)).toBeLessThanOrEqual(3);

    // Zero orphan edges and valid handle IDs
    const idSet = new Set(canvas.nodes.map((n) => n.id));
    for (const edge of canvas.edges) {
      expect(idSet.has(edge.source)).toBe(true);
      expect(idSet.has(edge.target)).toBe(true);
      expect(CANVAS_HANDLE_IDS).toContain(edge.sourceHandle);
      expect(CANVAS_HANDLE_IDS).toContain(edge.targetHandle);
    }

    // Progress counts only m1, m2, b1, b2 (1/4 done = 25%), ignoring st1 & stk1
    const progress = calculateCanvasProgress(canvas.nodes);
    expect(progress.counted).toBe(4);
    expect(progress.done).toBe(1);
    expect(progress.percent).toBe(25);
  });

  it("emits friendly warning for unknown stamp/sticker keys without failing", () => {
    const extracted = extractPathtreeInput(
      JSON.stringify({
        format: "pathtree/v1",
        nodes: [
          { id: "m1", kind: "milestone", title: "Draft Map", stamp: "made-up-stamp-999" },
        ],
      }),
    );
    expect(extracted.ok).toBe(true);
    if (!extracted.ok) return;

    const { canvas, warnings } = compilePathtreeToCanvas(extracted.doc);
    expect(canvas.nodes[0].data.stampKey).toBeUndefined();
    expect(warnings.some((w) => w.includes("made-up-stamp-999"))).toBe(true);
  });

  it("round-trips full backup losslessly while slim export strips positions & sketches", () => {
    const original: CanvasData = {
      nodes: [
        {
          id: "m1",
          type: "sketch" as const,
          position: { x: 120, y: 240 },
          data: {
            title: "Ship v4",
            status: "in_progress" as const,
            priority: "core" as const,
            color: "mint" as const,
            dueDate: "2027-01-15",
            notesMd: "Check CI",
            tasks: [{ id: "t1", title: "Run verify", isCompleted: true }],
            links: [{ id: "l1", title: "Repo", url: "https://example.com" }],
            isMilestone: true,
            kind: "milestone" as const,
            rotationDeg: 0,
            isPinnedStraight: false,
            stampKey: "stamp-new",
            stickerScale: 1,
          },
        },
        {
          id: "sk1",
          type: "sketch" as const,
          position: { x: 420, y: 240 },
          data: {
            title: "Architecture Doodle",
            status: "pending" as const,
            priority: "anytime" as const,
            color: "cream" as const,
            dueDate: null,
            notesMd: "",
            tasks: [],
            links: [],
            kind: "sketchCard" as const,
            rotationDeg: -1.2,
            isPinnedStraight: false,
            stickerScale: 1,
            sketch: {
              viewWidth: 260,
              viewHeight: 160,
              strokes: [{ color: "var(--ll-ink)", width: 2, points: [[10, 10], [80, 40]] }],
            },
          },
        },
      ],
      edges: [],
      meta: { preTidyPositions: { m1: { x: 99, y: 188 } } },
    };

    const slimStr = exportSlimPathtreeJson({ title: "Release", timeframe: "target" }, original);
    const slimParsed = JSON.parse(slimStr);
    expect(slimParsed.nodes).toHaveLength(1); // sketchCard stripped
    expect(slimParsed.nodes[0].position).toBeUndefined();
    expect(slimParsed.meta).toBeUndefined();

    const fullStr = exportFullPathtreeJson({ title: "Release", timeframe: "target" }, original);
    const reimported = extractPathtreeInput(fullStr);
    expect(reimported.ok).toBe(true);
    if (!reimported.ok) return;
    const compiled = compilePathtreeToCanvas(reimported.doc);
    expect(compiled.canvas.nodes).toHaveLength(2);
    expect(compiled.canvas.nodes[0].position).toEqual({ x: 120, y: 240 });
    expect(compiled.canvas.nodes[1].data.sketch?.strokes).toHaveLength(1);
    expect(compiled.canvas.meta.preTidyPositions).toEqual({ m1: { x: 99, y: 188 } });

    const md = exportPathtreeMarkdown({ title: "Release" }, original);
    expect(md).toContain("# Release");
    expect(md).toContain("## Ship v4");
    expect(md).toContain("- [x] Run verify");
    expect(md).toContain("[Repo](https://example.com)");
  });

  it("smart merges AI review suggestions while preserving local positions and completed progress", () => {
    const localCanvas = {
      nodes: [
        {
          id: "m1",
          type: "sketch" as const,
          position: { x: 45, y: 90 },
          data: {
            title: "HTTP Fundamentals",
            status: "done" as const,
            priority: "core" as const,
            color: "cream" as const,
            dueDate: null,
            notesMd: "My own note",
            tasks: [{ id: "t1", title: "Learn status codes", isCompleted: true }],
            links: [],
            isMilestone: true,
            kind: "milestone" as const,
            rotationDeg: 0,
            isPinnedStraight: false,
            stickerScale: 1,
          },
        },
      ],
      edges: [],
      meta: { preTidyPositions: { m1: { x: 12, y: 24 } } },
    };

    const incomingRes = extractPathtreeInput(
      JSON.stringify({
        format: "pathtree/v1",
        nodes: [
          {
            id: "m1",
            kind: "milestone",
            title: "HTTP Fundamentals",
            status: "pending",
            tasks: ["Learn status codes", "Practice cURL headers"],
            links: [{ title: "MDN", url: "https://developer.mozilla.org" }],
          },
          { id: "m2", kind: "milestone", title: "Databases" },
          { id: "tip-1", kind: "sticky", near: "m1", text: "Always inspect status codes." },
        ],
        edges: [{ from: "m1", to: "m2", label: "Next" }],
      }),
    );
    expect(incomingRes.ok).toBe(true);
    if (!incomingRes.ok) return;

    const compiled = compilePathtreeToCanvas(incomingRes.doc);
    const merged = smartMergePathtreeCanvas(localCanvas, compiled.canvas, compiled.warnings);

    const m1 = merged.canvas.nodes.find((n) => n.id === "m1")!;
    expect(m1.position).toEqual({ x: 45, y: 90 });
    expect(m1.data.status).toBe("done");
    expect(m1.data.tasks.find((t) => t.title === "Learn status codes")?.isCompleted).toBe(true);
    expect(m1.data.tasks.some((t) => t.title === "Practice cURL headers")).toBe(true);
    expect(m1.data.links).toHaveLength(1);
    expect(merged.diff.updated).toBe(1);
    expect(merged.diff.added).toBe(1);
    expect(merged.diff.stickiesAdded).toBe(1);
    expect(merged.diff.edgesAdded).toBe(1);
    expect(merged.canvas.meta.preTidyPositions).toEqual({ m1: { x: 12, y: 24 } });
  });

  it("enforces node and edge payload caps", () => {
    const tooManyNodes = Array.from({ length: MAX_EXCHANGE_NODES + 1 }, (_, i) => ({
      id: `n-${i}`,
      title: `Node ${i}`,
    }));
    const nodeCap = extractPathtreeInput(JSON.stringify({ format: "pathtree/v1", nodes: tooManyNodes }));
    expect(nodeCap.ok).toBe(false);

    const tooManyEdges = Array.from({ length: MAX_EXCHANGE_EDGES + 1 }, (_, i) => ({
      from: "a",
      to: `b-${i}`,
    }));
    const edgeCap = extractPathtreeInput(
      JSON.stringify({ format: "pathtree/v1", nodes: [{ id: "a", title: "Root" }], edges: tooManyEdges }),
    );
    expect(edgeCap.ok).toBe(false);
  });

  it("builds structured AI prompts embedding slim JSON for reviews", () => {
    const gen = buildGenerateRoadmapPrompt("Learn Rust", "monthly");
    expect(gen).toContain("pathtree/v1");
    expect(gen).toContain("Learn Rust");

    const notes = buildConvertNotesPrompt("Week 1: Variables\nWeek 2: Ownership");
    expect(notes).toContain("Week 1: Variables");

    const review = buildReviewRoadmapPrompt(
      { title: "Rust Path" },
      { nodes: [], edges: [], meta: { preTidyPositions: null } },
    );
    expect(review).toContain("Smart-Merge");
    expect(review).toContain('"title": "Rust Path"');
  });

  it("imports full beehive-pathtree.json shape with 12 nodes, 50 tasks, verbatim stickies, rose/cream colors, and evidence cross-edge", () => {
    const makeTasks = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, i) => `${prefix} task ${i + 1}`);

    const beehivePayload = {
      format: "pathtree/v1",
      title: "Beehive Launch Validation",
      timeframe: "target",
      nodes: [
        { id: "setup", kind: "milestone", title: "Setup", color: "cream", tasks: makeTasks("Setup", 6) },
        { id: "prepare", kind: "milestone", title: "Prepare", color: "cream", tasks: makeTasks("Prepare", 6) },
        { id: "interviews", kind: "milestone", title: "Interviews", color: "sky", tasks: makeTasks("Interview", 6) },
        { id: "market", kind: "milestone", title: "Market", color: "mint", tasks: makeTasks("Market", 6) },
        { id: "legal", kind: "milestone", title: "Legal", color: "rose", tasks: makeTasks("Legal", 5) },
        { id: "decide", kind: "milestone", title: "Decide", color: "lavender", checklist: makeTasks("Decide", 6) },
        { id: "b1", kind: "branch", parent: "setup", side: "left", title: "Tooling", color: "butter", tasks: makeTasks("Tool", 5) },
        { id: "b2", kind: "branch", parent: "interviews", side: "right", title: "Survey Alt", color: "rose", checklist: makeTasks("Survey", 5) },
        { id: "b3", kind: "branch", parent: "legal", side: "right", title: "IP Check", color: "cream", tasks: makeTasks("IP", 5) },
        { id: "st1", kind: "sticky", near: "setup", color: "butter", text: "Keep scope tiny during week 1." },
        { id: "st2", kind: "sticky", near: "interviews", color: "rose", body: "Ask about past behavior, not hypotheticals." },
        { id: "st3", kind: "sticky", near: "decide", color: "mint", content: "Require 5 paying letters of intent before scaling." },
      ],
      edges: [{ from: "interviews", to: "decide", style: "dotted", label: "evidence" }],
    };

    const extracted = extractPathtreeInput(JSON.stringify(beehivePayload));
    expect(extracted.ok).toBe(true);
    if (!extracted.ok) return;

    const { canvas, warnings } = compilePathtreeToCanvas(extracted.doc);
    expect(warnings).toEqual([]);
    expect(canvas.nodes).toHaveLength(12);

    const progress = calculateCanvasProgress(canvas.nodes);
    expect(progress.counted).toBe(9);

    const totalTasks = canvas.nodes.reduce((sum, n) => sum + n.data.tasks.length, 0);
    expect(totalTasks).toBe(50);

    expect(canvas.nodes.find((n) => n.id === "legal")?.data.color).toBe("rose");
    expect(canvas.nodes.find((n) => n.id === "setup")?.data.color).toBe("cream");
    expect(canvas.nodes.find((n) => n.id === "st1")?.data.title).toBe("Keep scope tiny during week 1.");
    expect(canvas.nodes.find((n) => n.id === "st2")?.data.title).toBe("Ask about past behavior, not hypotheticals.");
    expect(canvas.nodes.find((n) => n.id === "st3")?.data.title).toBe("Require 5 paying letters of intent before scaling.");

    // Verify spine chain + parent branches + dotted evidence cross-edge with valid handles
    const nodeIds = new Set(canvas.nodes.map((n) => n.id));
    for (const edge of canvas.edges) {
      expect(nodeIds.has(edge.source)).toBe(true);
      expect(nodeIds.has(edge.target)).toBe(true);
      expect(CANVAS_HANDLE_IDS).toContain(edge.sourceHandle);
      expect(CANVAS_HANDLE_IDS).toContain(edge.targetHandle);
    }

    const pairs = new Set(canvas.edges.map((e) => `${e.source}->${e.target}`));
    expect(pairs.has("setup->prepare")).toBe(true);
    expect(pairs.has("prepare->interviews")).toBe(true);
    expect(pairs.has("interviews->market")).toBe(true);
    expect(pairs.has("market->legal")).toBe(true);
    expect(pairs.has("legal->decide")).toBe(true);
    expect(pairs.has("setup->b1")).toBe(true);
    expect(pairs.has("interviews->b2")).toBe(true);
    expect(pairs.has("legal->b3")).toBe(true);

    const evidenceEdge = canvas.edges.find((e) => e.source === "interviews" && e.target === "decide");
    expect(evidenceEdge?.data?.style).toBe("dotted");
    expect(evidenceEdge?.data?.label).toBe("evidence");
    // Non-adjacent spine cross-edge must route on an outer side channel, never down the center spine
    expect(evidenceEdge?.sourceHandle).toBe(evidenceEdge?.targetHandle);
    expect(["left", "right"]).toContain(evidenceEdge?.sourceHandle);

    // Sticky near `setup` sits at setup's row Y (on the less crowded right side), not shifted down to node #2
    const setupNode = canvas.nodes.find((n) => n.id === "setup")!;
    const st1Node = canvas.nodes.find((n) => n.id === "st1")!;
    expect(st1Node.position.y).toBe(setupNode.position.y);
    expect(st1Node.position.x).toBeGreaterThan(setupNode.position.x);
  });

  it("also accepts format 'pathtree' with version '1.0'", () => {
    const res = extractPathtreeInput(
      JSON.stringify({
        format: "pathtree",
        version: "1.0",
        title: "Split Format Test",
        nodes: [{ id: "m1", kind: "milestone", title: "Start", checklist: ["First step"] }],
      }),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.doc.format).toBe("pathtree/v1");
    expect(res.doc.nodes[0].tasks).toHaveLength(1);
  });
});
