import { describe, expect, it } from "vitest";
import { buildRoadmapPosterSvg, escapeXml } from "@/lib/poster-export";
import type { CanvasData } from "@/lib/schemas/canvas";

describe("poster-export", () => {
  it("escapes XML special characters safely to prevent SVG injection", () => {
    const unsafe = `<script>alert("xss" & 'evil')</script>`;
    const escaped = escapeXml(unsafe);
    expect(escaped).toBe(
      "&lt;script&gt;alert(&quot;xss&quot; &amp; &apos;evil&apos;)&lt;/script&gt;",
    );
    expect(escaped).not.toContain("<script>");
  });

  it("renders a valid padded poster for an empty canvas", () => {
    const empty: CanvasData = { nodes: [], edges: [], meta: { preTidyPositions: null } };
    const result = buildRoadmapPosterSvg("My <Empty> Map", empty, "light");

    expect(result.width).toBeGreaterThanOrEqual(680);
    expect(result.height).toBeGreaterThanOrEqual(360);
    expect(result.svg).toContain("My &lt;Empty&gt; Map");
    expect(result.svg).toContain("Empty roadmap canvas");
    expect(result.svg).toContain("0/0 milestones done (0%)");
  });

  it("pads bounding box cleanly around a single node", () => {
    const single: CanvasData = {
      nodes: [
        {
          id: "n1",
          type: "sketch",
          position: { x: 400, y: -200 },
          data: {
            title: "Launch MVP",
            status: "done",
            priority: "core",
            color: "mint",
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
        },
      ],
      edges: [],
      meta: { preTidyPositions: null },
    };

    const result = buildRoadmapPosterSvg("Solo Map", single, "dark");
    expect(result.width).toBeGreaterThan(244);
    expect(result.height).toBeGreaterThan(86);
    expect(result.svg).toContain("Launch MVP");
    expect(result.svg).toContain("1/1 milestones done (100%)");
    expect(result.svg).toContain("DONE");
  });

  it("excludes orphan edges and excludes stickies from completion progress", () => {
    const multi: CanvasData = {
      nodes: [
        {
          id: "m1",
          type: "sketch",
          position: { x: 0, y: 0 },
          data: {
            title: "Phase 1",
            status: "done",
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
        },
        {
          id: "m2",
          type: "sketch",
          position: { x: 320, y: 120 },
          data: {
            title: "Phase 2",
            status: "pending",
            priority: "core",
            color: "sky",
            dueDate: null,
            notesMd: "",
            tasks: [],
            links: [],
            isMilestone: false,
            kind: "branch",
            rotationDeg: 0,
            isPinnedStraight: false,
            stickerScale: 1,
          },
        },
        {
          id: "st1",
          type: "sketch",
          position: { x: -120, y: 200 },
          data: {
            title: "Scratch <note>",
            status: "done",
            priority: "anytime",
            color: "butter",
            dueDate: null,
            notesMd: "",
            tasks: [],
            links: [],
            kind: "stickyNote",
            rotationDeg: -2.4,
            isPinnedStraight: false,
            stickerScale: 1,
          },
        },
        {
          id: "sk1",
          type: "sketch",
          position: { x: 100, y: 280 },
          data: {
            title: "Mini Diagram",
            status: "pending",
            priority: "anytime",
            color: "cream",
            dueDate: null,
            notesMd: "",
            tasks: [],
            links: [],
            kind: "sketchCard",
            rotationDeg: 0,
            isPinnedStraight: true,
            stickerScale: 1,
            sketch: {
              viewWidth: 260,
              viewHeight: 160,
              strokes: [{ color: "var(--ll-ink)", width: 2, points: [[10, 10], [40, 35]] }],
            },
          },
        },
      ],
      edges: [
        {
          id: "valid-edge",
          source: "m1",
          target: "m2",
          sourceHandle: "right",
          targetHandle: "left",
          type: "sketch",
          data: { style: "dotted", label: "Next <step>" },
        },
        {
          id: "orphan-edge",
          source: "m1",
          target: "missing-node",
          sourceHandle: "bottom",
          targetHandle: "top",
          type: "sketch",
          data: { style: "solid", label: "GHOST_ORPHAN" },
        },
      ],
      meta: { preTidyPositions: null },
    };

    const result = buildRoadmapPosterSvg("Multi Map", multi, "light");
    expect(result.svg).toContain("1/2 milestones done (50%)");
    expect(result.svg).toContain("Next &lt;step&gt;");
    expect(result.svg).not.toContain("GHOST_ORPHAN");
    expect(result.svg).toContain("Scratch &lt;note&gt;");
    expect(result.svg).toContain("rotate(-2.4");
    expect(result.svg).toContain("Mini Diagram");
  });
});
