import { describe, expect, it } from "vitest";
import {
  buildStructuredRoadmapLayout,
  calculateChecklistProgress,
  calculateRoadmapProgress,
  formatTargetDateCountdown,
  generateInviteToken,
  generateShortSlug,
  getDatabaseErrorMessage,
  getSafeAppUrl,
  normalizeAndValidateUrl,
} from "./roadmap-utils";
import { ROADMAP_TEMPLATES, getTemplateById } from "./roadmap-templates";
import {
  addLinkSchema,
  createRoadmapSchema,
  dashboardFilterSchema,
  signInSchema,
  updateNodeSchema,
} from "./schemas/roadmap";

const SAMPLE_UUID = "11111111-1111-4111-8111-111111111111";
const SAMPLE_NODE_UUID = "22222222-2222-4222-8222-222222222222";

describe("calculateRoadmapProgress", () => {
  it("returns zeros for an empty roadmap", () => {
    expect(calculateRoadmapProgress([])).toEqual({
      total: 0,
      counted: 0,
      done: 0,
      inProgress: 0,
      pending: 0,
      skipped: 0,
      percent: 0,
    });
  });

  it("computes counts and excludes skipped nodes from denominator", () => {
    const result = calculateRoadmapProgress([
      { status: "done" },
      { status: "done" },
      { status: "in_progress" },
      { status: "pending" },
      { status: "skipped" },
    ]);

    expect(result).toEqual({
      total: 5,
      counted: 4,
      done: 2,
      inProgress: 1,
      pending: 1,
      skipped: 1,
      percent: 50,
    });
  });

  it("handles all-skipped roadmaps without dividing by zero", () => {
    const result = calculateRoadmapProgress([
      { status: "skipped" },
      { status: "skipped" },
    ]);

    expect(result.counted).toBe(0);
    expect(result.percent).toBe(0);
    expect(result.skipped).toBe(2);
  });

  it("reaches 100% when every non-skipped node is done", () => {
    const result = calculateRoadmapProgress([
      { status: "done" },
      { status: "done" },
      { status: "skipped" },
    ]);

    expect(result.percent).toBe(100);
  });
});

describe("calculateChecklistProgress", () => {
  it("returns zero progress for empty checklist", () => {
    expect(calculateChecklistProgress([])).toEqual({
      done: 0,
      total: 0,
      percent: 0,
    });
  });

  it("calculates completed ratio accurately", () => {
    expect(
      calculateChecklistProgress([
        { is_completed: true },
        { is_completed: false },
        { is_completed: true },
        { is_completed: false },
      ]),
    ).toEqual({ done: 2, total: 4, percent: 50 });
  });
});

describe("normalizeAndValidateUrl", () => {
  it("auto-prepends https:// for bare domains and trims whitespace", () => {
    const res = normalizeAndValidateUrl("  developer.mozilla.org/en-US/docs  ");
    expect(res).toEqual({
      ok: true,
      url: "https://developer.mozilla.org/en-US/docs",
    });
  });

  it("preserves valid http:// and https:// URLs", () => {
    expect(normalizeAndValidateUrl("https://supabase.com/docs")).toEqual({
      ok: true,
      url: "https://supabase.com/docs",
    });
    expect(normalizeAndValidateUrl("http://localhost:3000/api/health")).toEqual({
      ok: true,
      url: "http://localhost:3000/api/health",
    });
  });

  it("strictly rejects dangerous and non-http/https schemes", () => {
    const badUrls = [
      "javascript:alert(1)",
      "JAVASCRIPT:void(0)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "ftp://example.com/file",
      "mailto:user@example.com",
      "//evil.com/path",
      "",
      "   ",
      "not a valid url",
      "singleword",
    ];

    for (const input of badUrls) {
      expect(normalizeAndValidateUrl(input).ok).toBe(false);
    }
  });
});

describe("buildStructuredRoadmapLayout", () => {
  it("returns empty rows and orphans for empty input", () => {
    expect(buildStructuredRoadmapLayout([])).toEqual({ rows: [], orphans: [] });
  });

  it("sorts center milestones and groups left/right branches deterministically", () => {
    const nodes = [
      { id: "m2", parent_id: null, branch_side: "center", sort_order: 2 },
      { id: "m1", parent_id: null, branch_side: "center", sort_order: 1 },
      { id: "b1-r2", parent_id: "m1", branch_side: "right", sort_order: 2 },
      { id: "b1-l1", parent_id: "m1", branch_side: "left", sort_order: 0 },
      { id: "b1-r1", parent_id: "m1", branch_side: "right", sort_order: 1 },
      { id: "orphan", parent_id: "missing", branch_side: "left", sort_order: 0 },
    ];

    const layout = buildStructuredRoadmapLayout(nodes);

    expect(layout.rows.map((row) => row.milestone.id)).toEqual(["m1", "m2"]);
    expect(layout.rows[0].leftBranches.map((n) => n.id)).toEqual(["b1-l1"]);
    expect(layout.rows[0].rightBranches.map((n) => n.id)).toEqual([
      "b1-r1",
      "b1-r2",
    ]);
    expect(layout.rows[1].leftBranches).toEqual([]);
    expect(layout.rows[1].rightBranches).toEqual([]);
    expect(layout.orphans.map((n) => n.id)).toEqual(["orphan"]);
  });

  it("breaks sort_order ties by created_at and then id", () => {
    const nodes = [
      {
        id: "b",
        parent_id: null,
        branch_side: "center",
        sort_order: 0,
        created_at: "2026-12-21T10:00:00Z",
      },
      {
        id: "a",
        parent_id: null,
        branch_side: "center",
        sort_order: 0,
        created_at: "2026-12-21T10:00:00Z",
      },
      {
        id: "c",
        parent_id: null,
        branch_side: "center",
        sort_order: 0,
        created_at: "2026-12-21T09:00:00Z",
      },
    ];

    const layout = buildStructuredRoadmapLayout(nodes);
    expect(layout.rows.map((row) => row.milestone.id)).toEqual(["c", "a", "b"]);
  });
});

describe("formatTargetDateCountdown", () => {
  it("handles null and invalid dates safely", () => {
    expect(formatTargetDateCountdown(null, "2026-12-21")).toBeNull();
    expect(formatTargetDateCountdown("2026-02-31", "2026-12-21")).toBeNull();
  });

  it("formats today, future, and overdue dates cleanly", () => {
    expect(formatTargetDateCountdown("2026-12-21", "2026-12-21")).toEqual({
      label: "Due today",
      daysRemaining: 0,
      isOverdue: false,
      isToday: true,
    });
    expect(formatTargetDateCountdown("2026-12-22", "2026-12-21")?.label).toBe(
      "1 day left",
    );
    expect(formatTargetDateCountdown("2026-12-26", "2026-12-21")?.label).toBe(
      "5 days left",
    );
    expect(formatTargetDateCountdown("2026-12-20", "2026-12-21")).toEqual({
      label: "1 day overdue",
      daysRemaining: -1,
      isOverdue: true,
      isToday: false,
    });
    expect(formatTargetDateCountdown("2026-12-18", "2026-12-21")?.label).toBe(
      "3 days overdue",
    );
  });
});

describe("slug & token generators", () => {
  it("generates URL-safe slugs and high-entropy invite tokens", () => {
    const slug = generateShortSlug(10);
    const token = generateInviteToken(24);
    expect(slug).toMatch(/^[a-z0-9]{10}$/);
    expect(token).toMatch(/^[a-f0-9]{48}$/);
    expect(generateShortSlug(10)).not.toBe(generateShortSlug(10));
    expect(generateInviteToken(24)).not.toBe(generateInviteToken(24));
  });
});

describe("getDatabaseErrorMessage", () => {
  it("maps known Postgres codes without exposing raw SQL", () => {
    expect(getDatabaseErrorMessage({ code: "42501" })).toContain("permission");
    expect(
      getDatabaseErrorMessage({ code: "22023", message: "Invite link has expired" }),
    ).toContain("expired");
    expect(
      getDatabaseErrorMessage({
        code: "XX000",
        message: "SELECT secret FROM pg_shadow",
      }, "Fallback error"),
    ).toBe("Fallback error");
  });
});

describe("starter templates integrity", () => {
  it("includes exactly 3 seeded templates plus blank", () => {
    expect(ROADMAP_TEMPLATES.map((t) => t.id)).toEqual([
      "daily-deep-work",
      "monthly-sprint",
      "backend-mini",
      "blank",
    ]);
    expect(getTemplateById("blank")?.nodes).toEqual([]);
  });

  it("ensures all template references, URLs, and title lengths satisfy DB constraints", () => {
    for (const template of ROADMAP_TEMPLATES) {
      expect(template.name.length).toBeGreaterThanOrEqual(1);
      expect(template.name.length).toBeLessThanOrEqual(120);

      const keys = new Set(template.nodes.map((node) => node.key));
      expect(keys.size).toBe(template.nodes.length);

      for (const node of template.nodes) {
        expect(node.title.trim().length).toBeGreaterThanOrEqual(1);
        expect(node.title.length).toBeLessThanOrEqual(140);

        if (node.parentKey) {
          expect(keys.has(node.parentKey)).toBe(true);
          expect(["left", "right"]).toContain(node.branchSide);
        } else {
          expect(node.branchSide).toBe("center");
        }

        for (const task of node.tasks) {
          expect(task.trim().length).toBeGreaterThanOrEqual(1);
          expect(task.length).toBeLessThanOrEqual(200);
        }

        for (const link of node.links) {
          expect(link.title.trim().length).toBeGreaterThanOrEqual(1);
          expect(link.title.length).toBeLessThanOrEqual(120);
          expect(normalizeAndValidateUrl(link.url).ok).toBe(true);
        }
      }
    }
  });
});

describe("Zod schemas", () => {
  it("normalizes link URLs and blocks javascript: URLs in addLinkSchema", () => {
    const valid = addLinkSchema.safeParse({
      nodeId: SAMPLE_NODE_UUID,
      roadmapId: SAMPLE_UUID,
      title: "MDN Docs",
      url: "developer.mozilla.org",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.url).toBe("https://developer.mozilla.org/");
    }

    const blocked = addLinkSchema.safeParse({
      nodeId: SAMPLE_NODE_UUID,
      roadmapId: SAMPLE_UUID,
      title: "Bad Link",
      url: "javascript:alert(1)",
    });
    expect(blocked.success).toBe(false);
  });

  it("validates createRoadmapSchema defaults and empty date transform", () => {
    const parsed = createRoadmapSchema.safeParse({
      title: "  My Q1 Target  ",
      targetDate: "",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title).toBe("My Q1 Target");
      expect(parsed.data.targetDate).toBeNull();
      expect(parsed.data.templateId).toBe("blank");
      expect(parsed.data.timeframeType).toBe("target");
    }
  });

  it("validates dashboardFilterSchema safely on invalid query params", () => {
    expect(
      dashboardFilterSchema.parse({ type: "bogus", q: "  backend  " }),
    ).toEqual({
      type: "all",
      q: "backend",
    });
  });

  it("requires expectedVersion >= 1 on updateNodeSchema", () => {
    const invalid = updateNodeSchema.safeParse({
      nodeId: SAMPLE_NODE_UUID,
      roadmapId: SAMPLE_UUID,
      title: "Node",
      status: "pending",
      priority: "core",
      dueDate: null,
      connectorStyle: "solid",
      branchSide: "center",
      notesMd: "",
      expectedVersion: 0,
    });
    expect(invalid.success).toBe(false);
  });

  it("validates signInSchema email & password", () => {
    expect(
      signInSchema.safeParse({ email: "bad", password: "123" }).success,
    ).toBe(false);
    expect(
      signInSchema.safeParse({
        email: "user@example.com",
        password: "secretpassword",
      }).success,
    ).toBe(true);
  });
});

describe("getSafeAppUrl", () => {
  it("never returns localhost in production and resolves Vercel URLs cleanly", () => {
    expect(
      getSafeAppUrl("http://localhost:3000/", {
        NODE_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "pathtree-roadmap.vercel.app/",
      }),
    ).toBe("https://pathtree-roadmap.vercel.app");

    expect(
      getSafeAppUrl(undefined, {
        NODE_ENV: "production",
        VERCEL_URL: "pathtree-preview-abc.vercel.app",
      }),
    ).toBe("https://pathtree-preview-abc.vercel.app");

    expect(
      getSafeAppUrl("http://localhost:3000", {
        NODE_ENV: "production",
      }),
    ).toBe("");

    expect(
      getSafeAppUrl("https://custom.example.com///", {
        NODE_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "pathtree-roadmap.vercel.app",
      }),
    ).toBe("https://custom.example.com");
  });

  it("rejects non-http(s) values and falls back to localhost in development", () => {
    expect(
      getSafeAppUrl("javascript:alert(1)", {
        NODE_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "pathtree-roadmap.vercel.app",
      }),
    ).toBe("https://pathtree-roadmap.vercel.app");

    expect(getSafeAppUrl(undefined, { NODE_ENV: "development" })).toBe(
      "http://localhost:3000",
    );
    expect(
      getSafeAppUrl("http://localhost:3000/", { NODE_ENV: "development" }),
    ).toBe("http://localhost:3000");
  });
});
