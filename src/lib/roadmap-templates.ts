import type {
  CanvasData,
  CanvasEdge,
  CanvasNode,
} from "@/lib/schemas/canvas";
import { getColorForPriority } from "@/lib/canvas-utils";
import type {
  BranchSide,
  ConnectorStyle,
  NodeKind,
  NodePriority,
  TemplateId,
  TimeframeType,
} from "@/lib/roadmap-utils";

export interface TemplateNodeSeed {
  key: string;
  parentKey?: string;
  nodeKind: NodeKind;
  branchSide: BranchSide;
  connectorStyle: ConnectorStyle;
  title: string;
  priority: NodePriority;
  notesMd: string;
  sortOrder: number;
  tasks: string[];
  links: { title: string; url: string }[];
}

export interface RoadmapTemplate {
  id: TemplateId;
  name: string;
  tagline: string;
  description: string;
  timeframeType: TimeframeType;
  nodes: TemplateNodeSeed[];
}

export const ROADMAP_TEMPLATES: RoadmapTemplate[] = [
  {
    id: "daily-deep-work",
    name: "Daily Deep-Work Plan",
    tagline: "Daily Focus · 3 milestones",
    description:
      "Structure a distraction-free workday with morning setup, deep focus blocks, and an evening shutdown ritual.",
    timeframeType: "daily",
    nodes: [
      {
        key: "morning",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Morning Setup & Priority Lock",
        priority: "core",
        notesMd: "Pick your **single most important outcome** before opening chat or email.",
        sortOrder: 0,
        tasks: [
          "Write down today's top 3 outcomes",
          "Silence notifications for 90 minutes",
        ],
        links: [],
      },
      {
        key: "morning-hydration",
        parentKey: "morning",
        nodeKind: "branch",
        branchSide: "left",
        connectorStyle: "dotted",
        title: "Zero-Phone First 20 Minutes",
        priority: "anytime",
        notesMd: "Keep attention calm before entering reactive work.",
        sortOrder: 0,
        tasks: ["Hydrate & stretch", "Review calendar blocks"],
        links: [],
      },
      {
        key: "morning-triage",
        parentKey: "morning",
        nodeKind: "branch",
        branchSide: "right",
        connectorStyle: "solid",
        title: "Clarify Definition of Done",
        priority: "core",
        notesMd: "Know the exact artifact you want shipped by noon.",
        sortOrder: 0,
        tasks: ["Break #1 task into 30-min steps"],
        links: [],
      },
      {
        key: "focus-blocks",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Deep Work Sprint Blocks",
        priority: "core",
        notesMd: "Run two uninterrupted **90-minute focus blocks** with a real break in between.",
        sortOrder: 1,
        tasks: [
          "Complete Deep Work Block #1 (90 min)",
          "Take a 15-min screen-free walk",
          "Complete Deep Work Block #2 (90 min)",
        ],
        links: [],
      },
      {
        key: "focus-pomodoro",
        parentKey: "focus-blocks",
        nodeKind: "branch",
        branchSide: "left",
        connectorStyle: "dotted",
        title: "50/10 Pomodoro Alternative",
        priority: "alternative",
        notesMd: "Use shorter 50-minute cycles on low-energy days.",
        sortOrder: 0,
        tasks: ["Set timer for 50 min focus / 10 min rest"],
        links: [],
      },
      {
        key: "shutdown",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Admin & Evening Shutdown",
        priority: "core",
        notesMd: "Close loops cleanly so tomorrow starts with momentum.",
        sortOrder: 2,
        tasks: [
          "Process inbox & team messages in one batch",
          "Capture tomorrow's #1 priority",
        ],
        links: [],
      },
    ],
  },
  {
    id: "monthly-sprint",
    name: "30-Day Skill Sprint",
    tagline: "Monthly Goal · 4 milestones",
    description:
      "Turn any new skill into four focused weekly milestones with deliberate practice, a mini-project, and a public review.",
    timeframeType: "monthly",
    nodes: [
      {
        key: "week-1",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Week 1: Foundations & Core Mental Model",
        priority: "core",
        notesMd: "Focus on the **20% of concepts** that unlock 80% of real usage.",
        sortOrder: 0,
        tasks: [
          "Pick one primary learning resource",
          "Summarize key terms in your own words",
        ],
        links: [],
      },
      {
        key: "week-1-scope",
        parentKey: "week-1",
        nodeKind: "branch",
        branchSide: "left",
        connectorStyle: "solid",
        title: "Define Measurable Outcome",
        priority: "core",
        notesMd: "What concrete thing will you be able to build or explain on Day 30?",
        sortOrder: 0,
        tasks: ["Write a 1-sentence Day 30 success metric"],
        links: [],
      },
      {
        key: "week-2",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Week 2: Guided Practice & Drills",
        priority: "core",
        notesMd: "Shift from passive reading to daily active recall and small reps.",
        sortOrder: 1,
        tasks: [
          "Complete 5 short focused practice sessions",
          "Log common mistakes & fixes",
        ],
        links: [],
      },
      {
        key: "week-2-community",
        parentKey: "week-2",
        nodeKind: "branch",
        branchSide: "right",
        connectorStyle: "dotted",
        title: "Find an Accountability Partner",
        priority: "anytime",
        notesMd: "Share a quick Friday update with a peer or study group.",
        sortOrder: 0,
        tasks: ["Send Week 2 check-in note"],
        links: [],
      },
      {
        key: "week-3",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Week 3: Build a Real Mini-Project",
        priority: "core",
        notesMd: "Apply the skill end-to-end without following a step-by-step tutorial.",
        sortOrder: 2,
        tasks: [
          "Scope a weekend-sized project",
          "Ship working v1",
          "Refactor one rough edge",
        ],
        links: [],
      },
      {
        key: "week-4",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Week 4: Review, Share & Next Sprint",
        priority: "core",
        notesMd: "Cement knowledge by teaching what you built and spotting remaining gaps.",
        sortOrder: 3,
        tasks: [
          "Write a short retrospective",
          "Share your artifact or notes",
        ],
        links: [],
      },
    ],
  },
  {
    id: "backend-mini",
    name: "Backend Roadmap Mini",
    tagline: "Target Path · 4 milestones",
    description:
      "A concise `roadmap.sh`-style starter covering HTTP & APIs, relational databases, authentication, and deployment.",
    timeframeType: "target",
    nodes: [
      {
        key: "http",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Internet, HTTP & REST APIs",
        priority: "core",
        notesMd: "Understand request/response lifecycles, status codes, headers, and idempotent methods.",
        sortOrder: 0,
        tasks: [
          "Learn GET, POST, PUT, PATCH, DELETE semantics",
          "Practice debugging with status codes (200, 201, 400, 401, 403, 404, 500)",
        ],
        links: [
          {
            title: "MDN HTTP Overview",
            url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview",
          },
        ],
      },
      {
        key: "http-json",
        parentKey: "http",
        nodeKind: "branch",
        branchSide: "left",
        connectorStyle: "solid",
        title: "REST vs. GraphQL vs. RPC",
        priority: "alternative",
        notesMd: "Know when simple REST/Server Actions beat GraphQL complexity.",
        sortOrder: 0,
        tasks: ["Compare payload & caching trade-offs"],
        links: [],
      },
      {
        key: "db",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Relational Databases (PostgreSQL)",
        priority: "core",
        notesMd: "Master normalization, foreign keys, indexes, transactions, and row-level security.",
        sortOrder: 1,
        tasks: [
          "Model a 1-to-many & many-to-many schema",
          "Add indexes for foreign keys and filter columns",
        ],
        links: [
          {
            title: "PostgreSQL Documentation",
            url: "https://www.postgresql.org/docs/",
          },
        ],
      },
      {
        key: "db-nosql",
        parentKey: "db",
        nodeKind: "branch",
        branchSide: "right",
        connectorStyle: "dotted",
        title: "When to Use JSONB or Redis",
        priority: "anytime",
        notesMd: "Use Redis for rate limits & caching; Postgres JSONB for flexible user payloads.",
        sortOrder: 0,
        tasks: ["Read Postgres JSONB indexing basics"],
        links: [],
      },
      {
        key: "auth",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Authentication, AuthZ & Security",
        priority: "core",
        notesMd: "Verify identity on the server, enforce ownership checks, and validate every input.",
        sortOrder: 2,
        tasks: [
          "Distinguish authentication vs. authorization",
          "Test cross-account access isolation (User B test)",
        ],
        links: [
          {
            title: "OWASP Top Ten",
            url: "https://owasp.org/www-project-top-ten/",
          },
        ],
      },
      {
        key: "auth-rls",
        parentKey: "auth",
        nodeKind: "branch",
        branchSide: "left",
        connectorStyle: "solid",
        title: "Row Level Security (RLS)",
        priority: "core",
        notesMd: "Enforce tenant isolation inside the database so mistakes never leak data.",
        sortOrder: 0,
        tasks: ["Write SELECT/INSERT/UPDATE/DELETE policies"],
        links: [
          {
            title: "Supabase RLS Guide",
            url: "https://supabase.com/docs/guides/database/postgres/row-level-security",
          },
        ],
      },
      {
        key: "deploy",
        nodeKind: "milestone",
        branchSide: "center",
        connectorStyle: "solid",
        title: "Testing, CI/CD & Production Ops",
        priority: "core",
        notesMd: "Automate typecheck, lint, unit tests, migrations, and uptime monitoring.",
        sortOrder: 3,
        tasks: [
          "Add a /api/health endpoint",
          "Verify automated builds in CI",
        ],
        links: [],
      },
    ],
  },
  {
    id: "blank",
    name: "Start Blank Roadmap",
    tagline: "Empty Canvas · Build from scratch",
    description:
      "Start with a clean slate and add your own center-spine milestones, left/right branches, checklists, and links.",
    timeframeType: "target",
    nodes: [],
  },
];

export function getTemplateById(id: TemplateId): RoadmapTemplate | undefined {
  return ROADMAP_TEMPLATES.find((template) => template.id === id);
}

/**
 * Generates a pre-positioned, color-coded hand-drawn `CanvasData` tree for any
 * starter template (center spine milestones at `x = 0`, branches at `±330`).
 */
export function buildTemplateCanvasData(templateId: TemplateId): CanvasData {
  const template = getTemplateById(templateId);
  if (!template || template.nodes.length === 0) {
    return { nodes: [], edges: [], meta: { preTidyPositions: null } };
  }

  const nodes: CanvasNode[] = [];
  const edges: CanvasEdge[] = [];
  const milestonePos = new Map<string, { x: number; y: number; id: string }>();

  const milestones = template.nodes
    .filter((seed) => !seed.parentKey)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  let prevMilestoneId: string | null = null;
  let currentY = 0;

  for (const ms of milestones) {
    const msId = `tpl-${template.id}-${ms.key}`;
    milestonePos.set(ms.key, { x: 0, y: currentY, id: msId });

    nodes.push({
      id: msId,
      type: "sketch",
      position: { x: 0, y: currentY },
      data: {
        title: ms.title,
        status: "pending",
        priority: ms.priority,
        color: getColorForPriority(ms.priority, true),
        dueDate: null,
        notesMd: ms.notesMd,
        tasks: ms.tasks.map((title, idx) => ({
          id: `${msId}-t${idx}`,
          title,
          isCompleted: false,
        })),
        links: ms.links.map((link, idx) => ({
          id: `${msId}-l${idx}`,
          title: link.title,
          url: link.url,
        })),
        isMilestone: true,
        kind: "milestone",
        rotationDeg: 0,
        isPinnedStraight: false,
        stickerScale: 1,
      },
    });

    if (prevMilestoneId) {
      edges.push({
        id: `e-${prevMilestoneId}-${msId}`,
        source: prevMilestoneId,
        target: msId,
        sourceHandle: "bottom",
        targetHandle: "top",
        type: "sketch",
        data: { style: "solid" },
      });
    }

    const branches = template.nodes
      .filter((seed) => seed.parentKey === ms.key)
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder);

    let leftIdx = 0;
    let rightIdx = 0;

    for (const branch of branches) {
      const branchId = `tpl-${template.id}-${branch.key}`;
      const isLeft = branch.branchSide === "left";
      const x = isLeft ? -340 : 340;
      const y = currentY + (isLeft ? leftIdx : rightIdx) * 120;
      if (isLeft) leftIdx += 1;
      else rightIdx += 1;

      nodes.push({
        id: branchId,
        type: "sketch",
        position: { x, y },
        data: {
          title: branch.title,
          status: "pending",
          priority: branch.priority,
          color: getColorForPriority(branch.priority, false),
          dueDate: null,
          notesMd: branch.notesMd,
          tasks: branch.tasks.map((title, idx) => ({
            id: `${branchId}-t${idx}`,
            title,
            isCompleted: false,
          })),
          links: branch.links.map((link, idx) => ({
            id: `${branchId}-l${idx}`,
            title: link.title,
            url: link.url,
          })),
          isMilestone: false,
          kind: "branch",
          rotationDeg: 0,
          isPinnedStraight: false,
          stickerScale: 1,
        },
      });

      edges.push({
        id: `e-${msId}-${branchId}`,
        source: msId,
        target: branchId,
        sourceHandle: isLeft ? "left" : "right",
        targetHandle: isLeft ? "right" : "left",
        type: "sketch",
        data: { style: branch.connectorStyle },
      });
    }

    const extraRows = Math.max(0, Math.max(leftIdx, rightIdx) - 1);
    currentY += 190 + extraRows * 90;
    prevMilestoneId = msId;
  }

  return { nodes, edges, meta: { preTidyPositions: null } };
}
