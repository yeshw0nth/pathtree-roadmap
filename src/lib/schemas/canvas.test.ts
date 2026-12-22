import { describe, expect, it } from "vitest";
import {
  EMPTY_CANVAS_DATA,
  canvasDataSchema,
  parseCanvasData,
  saveRoadmapCanvasSchema,
} from "./canvas";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("canvasDataSchema", () => {
  it("accepts a valid sketch canvas with nodes, edges, tasks, and links", () => {
    const parsed = canvasDataSchema.safeParse({
      nodes: [
        {
          id: "n-1",
          type: "sketch",
          position: { x: 0, y: 0 },
          data: {
            title: "  Learn HTTP  ",
            status: "in_progress",
            priority: "core",
            color: "cream",
            dueDate: "",
            notesMd: "Status codes first",
            tasks: [{ id: "t-1", title: "Read MDN", isCompleted: true }],
            links: [
              {
                id: "l-1",
                title: "MDN HTTP",
                url: "developer.mozilla.org/en-US/docs/Web/HTTP",
              },
            ],
            isMilestone: true,
          },
        },
        {
          id: "n-2",
          position: { x: 340, y: 0 },
          data: { title: "REST APIs" },
        },
      ],
      edges: [
        {
          id: "e-n1-n2",
          source: "n-1",
          target: "n-2",
          sourceHandle: "right",
          targetHandle: "left",
          data: { style: "dotted" },
        },
      ],
      viewport: { x: 100, y: 40, zoom: 1 },
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.nodes[0].data.title).toBe("Learn HTTP");
      expect(parsed.data.nodes[0].data.dueDate).toBeNull();
      expect(parsed.data.nodes[0].data.links[0].url).toBe(
        "https://developer.mozilla.org/en-US/docs/Web/HTTP",
      );
      expect(parsed.data.nodes[1].type).toBe("sketch");
      expect(parsed.data.nodes[1].data.color).toBe("cream");
      expect(parsed.data.edges[0].data.style).toBe("dotted");
    }
  });

  it("rejects javascript: URLs inside embedded node links", () => {
    const parsed = canvasDataSchema.safeParse({
      nodes: [
        {
          id: "n-1",
          position: { x: 0, y: 0 },
          data: {
            title: "Bad link node",
            links: [{ id: "l-1", title: "XSS", url: "javascript:alert(1)" }],
          },
        },
      ],
      edges: [],
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects non-finite coordinates like NaN or Infinity", () => {
    const parsed = canvasDataSchema.safeParse({
      nodes: [
        {
          id: "n-1",
          position: { x: Number.NaN, y: 0 },
          data: { title: "Broken position" },
        },
      ],
      edges: [],
    });
    expect(parsed.success).toBe(false);

    const parsedInf = canvasDataSchema.safeParse({
      nodes: [
        {
          id: "n-1",
          position: { x: 0, y: Number.POSITIVE_INFINITY },
          data: { title: "Infinite position" },
        },
      ],
      edges: [],
    });
    expect(parsedInf.success).toBe(false);
  });

  it("enforces max nodes bound (300)", () => {
    const tooMany = Array.from({ length: 301 }, (_, idx) => ({
      id: `n-${idx}`,
      position: { x: idx, y: 0 },
      data: { title: `Node ${idx}` },
    }));

    expect(canvasDataSchema.safeParse({ nodes: tooMany, edges: [] }).success).toBe(
      false,
    );
  });

  it("falls back to EMPTY_CANVAS_DATA on corrupt DB payload", () => {
    expect(parseCanvasData(null)).toEqual(EMPTY_CANVAS_DATA);
    expect(parseCanvasData("not-an-object")).toEqual(EMPTY_CANVAS_DATA);
    expect(parseCanvasData({ nodes: "bad", edges: [] })).toEqual(EMPTY_CANVAS_DATA);
  });
});

describe("saveRoadmapCanvasSchema", () => {
  it("validates roadmapId UUID and normalizes empty expectedUpdatedAt", () => {
    const parsed = saveRoadmapCanvasSchema.safeParse({
      roadmapId: VALID_UUID,
      canvasData: { nodes: [], edges: [] },
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.expectedUpdatedAt).toBeNull();
    }

    expect(
      saveRoadmapCanvasSchema.safeParse({
        roadmapId: "not-a-uuid",
        canvasData: { nodes: [], edges: [] },
      }).success,
    ).toBe(false);
  });
});
