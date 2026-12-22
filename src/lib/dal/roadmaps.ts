import { calculateCanvasProgress, sanitizeCanvasData } from "@/lib/canvas-utils";
import type { CanvasData } from "@/lib/schemas/canvas";
import {
  type MemberRole,
  type RoadmapProgress,
  type TimeframeType,
} from "@/lib/roadmap-utils";
import { createClient } from "@/lib/supabase/server";

export type RoadmapAccessRole = "owner" | MemberRole | "viewer_public";

export interface DashboardRoadmapItem {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  timeframe_type: TimeframeType;
  target_date: string | null;
  is_public: boolean;
  share_slug: string;
  updated_at: string;
  role: "owner" | MemberRole;
  progress: RoadmapProgress;
}

export interface RoadmapRecord {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  timeframe_type: string;
  target_date: string | null;
  is_public: boolean;
  share_slug: string;
  version: number;
  updated_at: string;
  last_edited_by: string | null;
}

export interface RoadmapNodeItem {
  id: string;
  roadmap_id: string;
  parent_id: string | null;
  node_kind: string;
  branch_side: string;
  connector_style: string;
  title: string;
  status: string;
  priority: string;
  due_date: string | null;
  notes_md: string;
  sort_order: number;
  version: number;
  created_at: string;
}

export interface RoadmapTaskItem {
  id: string;
  node_id: string;
  roadmap_id: string;
  title: string;
  is_completed: boolean;
  sort_order: number;
}

export interface RoadmapLinkItem {
  id: string;
  node_id: string;
  roadmap_id: string;
  title: string;
  url: string;
}

export interface RoadmapMemberItem {
  id: string;
  user_id: string;
  role: string;
  created_at: string;
}

export interface RoadmapInviteItem {
  id: string;
  role: string;
  token: string;
  expires_at: string;
  max_uses: number;
  uses_count: number;
}

export interface RoadmapDetailData {
  roadmap: RoadmapRecord;
  role: RoadmapAccessRole;
  canvasData: CanvasData;
  members: RoadmapMemberItem[];
  invites: RoadmapInviteItem[];
}

export async function getDashboardData(
  userId: string,
  filters: { type: "all" | TimeframeType; q: string },
): Promise<{
  myRoadmaps: DashboardRoadmapItem[];
  sharedRoadmaps: DashboardRoadmapItem[];
}> {
  const supabase = await createClient();

  let ownedQuery = supabase
    .from("roadmaps")
    .select(
      "id, owner_id, title, description, timeframe_type, target_date, is_public, share_slug, updated_at, canvas_data",
    )
    .eq("owner_id", userId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (filters.type !== "all") {
    ownedQuery = ownedQuery.eq("timeframe_type", filters.type);
  }
  if (filters.q) {
    ownedQuery = ownedQuery.ilike("title", `%${filters.q}%`);
  }

  const [ownedRes, membershipsRes] = await Promise.all([
    ownedQuery,
    supabase
      .from("roadmap_members")
      .select("roadmap_id, role")
      .eq("user_id", userId)
      .limit(50),
  ]);

  const ownedRows = ownedRes.data ?? [];
  const memberships = membershipsRes.data ?? [];
  const memberRoleMap = new Map<string, MemberRole>();
  const sharedIds: string[] = [];

  for (const membership of memberships) {
    if (membership.role === "editor" || membership.role === "viewer") {
      memberRoleMap.set(membership.roadmap_id, membership.role);
      sharedIds.push(membership.roadmap_id);
    }
  }

  let sharedRows: typeof ownedRows = [];
  if (sharedIds.length > 0) {
    let sharedQuery = supabase
      .from("roadmaps")
      .select(
        "id, owner_id, title, description, timeframe_type, target_date, is_public, share_slug, updated_at, canvas_data",
      )
      .in("id", sharedIds)
      .neq("owner_id", userId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(50);

    if (filters.type !== "all") {
      sharedQuery = sharedQuery.eq("timeframe_type", filters.type);
    }
    if (filters.q) {
      sharedQuery = sharedQuery.ilike("title", `%${filters.q}%`);
    }

    const sharedRes = await sharedQuery;
    sharedRows = sharedRes.data ?? [];
  }

  const mapRow = (
    row: (typeof ownedRows)[number],
    role: "owner" | MemberRole,
  ): DashboardRoadmapItem => {
    const parsed = sanitizeCanvasData(row.canvas_data);
    return {
      id: row.id,
      owner_id: row.owner_id,
      title: row.title,
      description: row.description,
      timeframe_type: row.timeframe_type as TimeframeType,
      target_date: row.target_date,
      is_public: row.is_public,
      share_slug: row.share_slug,
      updated_at: row.updated_at,
      role,
      progress: calculateCanvasProgress(parsed.nodes),
    };
  };

  return {
    myRoadmaps: ownedRows.map((row) => mapRow(row, "owner")),
    sharedRoadmaps: sharedRows.map((row) =>
      mapRow(row, memberRoleMap.get(row.id) ?? "viewer"),
    ),
  };
}

export async function getRoadmapEditorData(
  roadmapId: string,
  userId: string,
): Promise<RoadmapDetailData | null> {
  const supabase = await createClient();

  const { data: roadmap } = await supabase
    .from("roadmaps")
    .select(
      "id, owner_id, title, description, timeframe_type, target_date, is_public, share_slug, version, updated_at, last_edited_by, canvas_data",
    )
    .eq("id", roadmapId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!roadmap) {
    return null;
  }

  const isOwner = roadmap.owner_id === userId;

  const [membersRes, invitesRes] = await Promise.all([
    supabase
      .from("roadmap_members")
      .select("id, user_id, role, created_at")
      .eq("roadmap_id", roadmapId)
      .order("created_at", { ascending: true })
      .limit(50),
    isOwner
      ? supabase
          .from("roadmap_invites")
          .select("id, role, token, expires_at, max_uses, uses_count")
          .eq("roadmap_id", roadmapId)
          .order("created_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] }),
  ]);

  const members = membersRes.data ?? [];
  let role: RoadmapAccessRole = "viewer_public";
  if (isOwner) {
    role = "owner";
  } else {
    const mine = members.find((m) => m.user_id === userId);
    if (mine?.role === "editor") role = "editor";
    else if (mine?.role === "viewer") role = "viewer";
    else if (!roadmap.is_public) return null;
  }

  return {
    roadmap: {
      id: roadmap.id,
      owner_id: roadmap.owner_id,
      title: roadmap.title,
      description: roadmap.description,
      timeframe_type: roadmap.timeframe_type,
      target_date: roadmap.target_date,
      is_public: roadmap.is_public,
      share_slug: roadmap.share_slug,
      version: roadmap.version,
      updated_at: roadmap.updated_at,
      last_edited_by: roadmap.last_edited_by,
    },
    role,
    canvasData: sanitizeCanvasData(roadmap.canvas_data),
    members,
    invites: invitesRes.data ?? [],
  };
}

export async function getPublicRoadmapData(
  shareSlug: string,
): Promise<{ roadmap: RoadmapRecord; canvasData: CanvasData } | null> {
  const supabase = await createClient();

  const { data: roadmap } = await supabase
    .from("roadmaps")
    .select(
      "id, owner_id, title, description, timeframe_type, target_date, is_public, share_slug, version, updated_at, last_edited_by, canvas_data",
    )
    .eq("share_slug", shareSlug)
    .eq("is_public", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (!roadmap) {
    return null;
  }

  return {
    roadmap: {
      id: roadmap.id,
      owner_id: roadmap.owner_id,
      title: roadmap.title,
      description: roadmap.description,
      timeframe_type: roadmap.timeframe_type,
      target_date: roadmap.target_date,
      is_public: roadmap.is_public,
      share_slug: roadmap.share_slug,
      version: roadmap.version,
      updated_at: roadmap.updated_at,
      last_edited_by: roadmap.last_edited_by,
    },
    canvasData: sanitizeCanvasData(roadmap.canvas_data),
  };
}
