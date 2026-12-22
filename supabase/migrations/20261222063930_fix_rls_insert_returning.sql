-- Fix PostgreSQL RLS INSERT ... RETURNING trap on public.roadmaps
--
-- Root cause:
--   roadmaps_select previously called public.can_read_roadmap(id), a STABLE
--   SECURITY DEFINER function that re-queried public.roadmaps. During
--   `INSERT INTO public.roadmaps (...) VALUES (...) RETURNING id` (used by
--   PostgREST `.insert(...).select('id').single()`), PostgreSQL evaluates
--   roadmaps_select using the statement's pre-INSERT snapshot. The new row is
--   invisible to can_read_roadmap(id), triggering SQLSTATE 42501:
--   "new row violates row-level security policy for table \"roadmaps\"".
--
-- Fix:
--   1. Add public.is_roadmap_member(p_roadmap_id uuid), a SECURITY DEFINER
--      helper that queries ONLY public.roadmap_members (no self-query, no RLS
--      recursion).
--   2. Rewrite roadmaps_select to check deleted_at, owner_id, and is_public
--      directly against the row, delegating membership lookup to
--      public.is_roadmap_member(id).
--   3. Ensure explicit least-privilege table grants for anon and authenticated.

CREATE OR REPLACE FUNCTION public.is_roadmap_member(p_roadmap_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.roadmap_members m
      WHERE m.roadmap_id = p_roadmap_id
        AND m.user_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_roadmap_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_roadmap_member(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "roadmaps_select" ON public.roadmaps;
CREATE POLICY "roadmaps_select"
  ON public.roadmaps
  FOR SELECT
  TO anon, authenticated
  USING (
    deleted_at IS NULL
    AND (
      owner_id = auth.uid()
      OR is_public = true
      OR public.is_roadmap_member(id)
    )
  );

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE
  public.roadmaps,
  public.roadmap_nodes,
  public.roadmap_node_tasks,
  public.roadmap_node_links
TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.roadmaps,
  public.roadmap_members,
  public.roadmap_invites,
  public.roadmap_nodes,
  public.roadmap_node_tasks,
  public.roadmap_node_links
TO authenticated;
