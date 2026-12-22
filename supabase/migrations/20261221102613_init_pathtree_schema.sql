-- PathTree Phase 1 Initial Schema
-- Tables, composite integrity FKs, indexes, updated_at triggers,
-- SECURITY DEFINER RLS helpers, explicit RLS policies, and atomic RPCs.

-- ============================================================================
-- 1. UTILITY TRIGGER FUNCTION
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. TABLES & CONSTRAINTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.roadmaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '',
  timeframe_type text NOT NULL DEFAULT 'target' CHECK (timeframe_type IN ('daily', 'monthly', 'target', 'general')),
  target_date date,
  is_public boolean NOT NULL DEFAULT false,
  share_slug text UNIQUE NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.roadmap_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('editor', 'viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roadmap_members_roadmap_user_key UNIQUE (roadmap_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.roadmap_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token text UNIQUE NOT NULL,
  role text NOT NULL CHECK (role IN ('editor', 'viewer')),
  expires_at timestamptz NOT NULL,
  max_uses integer NOT NULL DEFAULT 25 CHECK (max_uses > 0),
  uses_count integer NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.roadmap_nodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  parent_id uuid,
  node_kind text NOT NULL DEFAULT 'milestone' CHECK (node_kind IN ('milestone', 'branch', 'group')),
  branch_side text NOT NULL DEFAULT 'center' CHECK (branch_side IN ('center', 'left', 'right')),
  connector_style text NOT NULL DEFAULT 'solid' CHECK (connector_style IN ('solid', 'dotted')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 140),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'done', 'skipped')),
  priority text NOT NULL DEFAULT 'core' CHECK (priority IN ('core', 'alternative', 'anytime')),
  due_date date,
  notes_md text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roadmap_nodes_id_roadmap_key UNIQUE (id, roadmap_id),
  CONSTRAINT roadmap_nodes_parent_roadmap_fk
    FOREIGN KEY (parent_id, roadmap_id)
    REFERENCES public.roadmap_nodes(id, roadmap_id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.roadmap_node_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  node_id uuid NOT NULL,
  roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  is_completed boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roadmap_node_tasks_node_roadmap_fk
    FOREIGN KEY (node_id, roadmap_id)
    REFERENCES public.roadmap_nodes(id, roadmap_id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.roadmap_node_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  node_id uuid NOT NULL,
  roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  url text NOT NULL CHECK (url ~* '^https?://'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roadmap_node_links_node_roadmap_fk
    FOREIGN KEY (node_id, roadmap_id)
    REFERENCES public.roadmap_nodes(id, roadmap_id)
    ON DELETE CASCADE
);

-- ============================================================================
-- 3. INDEXES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_roadmaps_owner_deleted
  ON public.roadmaps (owner_id, deleted_at);

CREATE INDEX IF NOT EXISTS idx_roadmaps_public_slug
  ON public.roadmaps (share_slug)
  WHERE is_public = true;

CREATE INDEX IF NOT EXISTS idx_roadmap_members_roadmap
  ON public.roadmap_members (roadmap_id);

CREATE INDEX IF NOT EXISTS idx_roadmap_members_user
  ON public.roadmap_members (user_id);

CREATE INDEX IF NOT EXISTS idx_roadmap_invites_roadmap
  ON public.roadmap_invites (roadmap_id);

CREATE INDEX IF NOT EXISTS idx_roadmap_invites_token
  ON public.roadmap_invites (token);

CREATE INDEX IF NOT EXISTS idx_roadmap_nodes_roadmap_sort
  ON public.roadmap_nodes (roadmap_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_roadmap_nodes_parent
  ON public.roadmap_nodes (parent_id);

CREATE INDEX IF NOT EXISTS idx_roadmap_node_tasks_node_sort
  ON public.roadmap_node_tasks (node_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_roadmap_node_tasks_roadmap
  ON public.roadmap_node_tasks (roadmap_id);

CREATE INDEX IF NOT EXISTS idx_roadmap_node_links_node
  ON public.roadmap_node_links (node_id);

CREATE INDEX IF NOT EXISTS idx_roadmap_node_links_roadmap
  ON public.roadmap_node_links (roadmap_id);

-- ============================================================================
-- 4. UPDATED_AT TRIGGERS
-- ============================================================================
DROP TRIGGER IF EXISTS trg_roadmaps_updated_at ON public.roadmaps;
CREATE TRIGGER trg_roadmaps_updated_at
  BEFORE UPDATE ON public.roadmaps
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_roadmap_nodes_updated_at ON public.roadmap_nodes;
CREATE TRIGGER trg_roadmap_nodes_updated_at
  BEFORE UPDATE ON public.roadmap_nodes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_roadmap_node_tasks_updated_at ON public.roadmap_node_tasks;
CREATE TRIGGER trg_roadmap_node_tasks_updated_at
  BEFORE UPDATE ON public.roadmap_node_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 5. SECURITY DEFINER RLS HELPER FUNCTIONS (PREVENT RECURSION)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_roadmap_owner(p_roadmap_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.roadmaps r
    WHERE r.id = p_roadmap_id
      AND r.owner_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.can_read_roadmap(p_roadmap_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.roadmaps r
    WHERE r.id = p_roadmap_id
      AND r.deleted_at IS NULL
      AND (
        r.owner_id = auth.uid()
        OR r.is_public = true
        OR EXISTS (
          SELECT 1
          FROM public.roadmap_members m
          WHERE m.roadmap_id = r.id
            AND m.user_id = auth.uid()
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_edit_roadmap(p_roadmap_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.roadmaps r
      WHERE r.id = p_roadmap_id
        AND r.deleted_at IS NULL
        AND (
          r.owner_id = auth.uid()
          OR EXISTS (
            SELECT 1
            FROM public.roadmap_members m
            WHERE m.roadmap_id = r.id
              AND m.user_id = auth.uid()
              AND m.role = 'editor'
          )
        )
    );
$$;

REVOKE ALL ON FUNCTION public.is_roadmap_owner(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_roadmap_owner(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.can_read_roadmap(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_read_roadmap(uuid) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.can_edit_roadmap(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_edit_roadmap(uuid) TO authenticated;

-- ============================================================================
-- 6. ENABLE ROW LEVEL SECURITY & EXPLICIT POLICIES
-- ============================================================================
ALTER TABLE public.roadmaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_node_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_node_links ENABLE ROW LEVEL SECURITY;

-- roadmaps
DROP POLICY IF EXISTS "roadmaps_select" ON public.roadmaps;
CREATE POLICY "roadmaps_select"
  ON public.roadmaps
  FOR SELECT
  TO anon, authenticated
  USING (public.can_read_roadmap(id));

DROP POLICY IF EXISTS "roadmaps_insert" ON public.roadmaps;
CREATE POLICY "roadmaps_insert"
  ON public.roadmaps
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "roadmaps_update" ON public.roadmaps;
CREATE POLICY "roadmaps_update"
  ON public.roadmaps
  FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "roadmaps_delete" ON public.roadmaps;
CREATE POLICY "roadmaps_delete"
  ON public.roadmaps
  FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- roadmap_members
DROP POLICY IF EXISTS "roadmap_members_select" ON public.roadmap_members;
CREATE POLICY "roadmap_members_select"
  ON public.roadmap_members
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_roadmap_owner(roadmap_id));

DROP POLICY IF EXISTS "roadmap_members_insert" ON public.roadmap_members;
CREATE POLICY "roadmap_members_insert"
  ON public.roadmap_members
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_roadmap_owner(roadmap_id));

DROP POLICY IF EXISTS "roadmap_members_update" ON public.roadmap_members;
CREATE POLICY "roadmap_members_update"
  ON public.roadmap_members
  FOR UPDATE
  TO authenticated
  USING (public.is_roadmap_owner(roadmap_id))
  WITH CHECK (public.is_roadmap_owner(roadmap_id));

DROP POLICY IF EXISTS "roadmap_members_delete" ON public.roadmap_members;
CREATE POLICY "roadmap_members_delete"
  ON public.roadmap_members
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid() OR public.is_roadmap_owner(roadmap_id));

-- roadmap_invites
DROP POLICY IF EXISTS "roadmap_invites_select" ON public.roadmap_invites;
CREATE POLICY "roadmap_invites_select"
  ON public.roadmap_invites
  FOR SELECT
  TO authenticated
  USING (public.is_roadmap_owner(roadmap_id));

DROP POLICY IF EXISTS "roadmap_invites_insert" ON public.roadmap_invites;
CREATE POLICY "roadmap_invites_insert"
  ON public.roadmap_invites
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_roadmap_owner(roadmap_id)
    AND created_by = auth.uid()
  );

DROP POLICY IF EXISTS "roadmap_invites_delete" ON public.roadmap_invites;
CREATE POLICY "roadmap_invites_delete"
  ON public.roadmap_invites
  FOR DELETE
  TO authenticated
  USING (public.is_roadmap_owner(roadmap_id));

-- roadmap_nodes
DROP POLICY IF EXISTS "roadmap_nodes_select" ON public.roadmap_nodes;
CREATE POLICY "roadmap_nodes_select"
  ON public.roadmap_nodes
  FOR SELECT
  TO anon, authenticated
  USING (public.can_read_roadmap(roadmap_id));

DROP POLICY IF EXISTS "roadmap_nodes_insert" ON public.roadmap_nodes;
CREATE POLICY "roadmap_nodes_insert"
  ON public.roadmap_nodes
  FOR INSERT
  TO authenticated
  WITH CHECK (public.can_edit_roadmap(roadmap_id));

DROP POLICY IF EXISTS "roadmap_nodes_update" ON public.roadmap_nodes;
CREATE POLICY "roadmap_nodes_update"
  ON public.roadmap_nodes
  FOR UPDATE
  TO authenticated
  USING (public.can_edit_roadmap(roadmap_id))
  WITH CHECK (public.can_edit_roadmap(roadmap_id));

DROP POLICY IF EXISTS "roadmap_nodes_delete" ON public.roadmap_nodes;
CREATE POLICY "roadmap_nodes_delete"
  ON public.roadmap_nodes
  FOR DELETE
  TO authenticated
  USING (public.can_edit_roadmap(roadmap_id));

-- roadmap_node_tasks
DROP POLICY IF EXISTS "roadmap_node_tasks_select" ON public.roadmap_node_tasks;
CREATE POLICY "roadmap_node_tasks_select"
  ON public.roadmap_node_tasks
  FOR SELECT
  TO anon, authenticated
  USING (public.can_read_roadmap(roadmap_id));

DROP POLICY IF EXISTS "roadmap_node_tasks_insert" ON public.roadmap_node_tasks;
CREATE POLICY "roadmap_node_tasks_insert"
  ON public.roadmap_node_tasks
  FOR INSERT
  TO authenticated
  WITH CHECK (public.can_edit_roadmap(roadmap_id));

DROP POLICY IF EXISTS "roadmap_node_tasks_update" ON public.roadmap_node_tasks;
CREATE POLICY "roadmap_node_tasks_update"
  ON public.roadmap_node_tasks
  FOR UPDATE
  TO authenticated
  USING (public.can_edit_roadmap(roadmap_id))
  WITH CHECK (public.can_edit_roadmap(roadmap_id));

DROP POLICY IF EXISTS "roadmap_node_tasks_delete" ON public.roadmap_node_tasks;
CREATE POLICY "roadmap_node_tasks_delete"
  ON public.roadmap_node_tasks
  FOR DELETE
  TO authenticated
  USING (public.can_edit_roadmap(roadmap_id));

-- roadmap_node_links
DROP POLICY IF EXISTS "roadmap_node_links_select" ON public.roadmap_node_links;
CREATE POLICY "roadmap_node_links_select"
  ON public.roadmap_node_links
  FOR SELECT
  TO anon, authenticated
  USING (public.can_read_roadmap(roadmap_id));

DROP POLICY IF EXISTS "roadmap_node_links_insert" ON public.roadmap_node_links;
CREATE POLICY "roadmap_node_links_insert"
  ON public.roadmap_node_links
  FOR INSERT
  TO authenticated
  WITH CHECK (public.can_edit_roadmap(roadmap_id));

DROP POLICY IF EXISTS "roadmap_node_links_update" ON public.roadmap_node_links;
CREATE POLICY "roadmap_node_links_update"
  ON public.roadmap_node_links
  FOR UPDATE
  TO authenticated
  USING (public.can_edit_roadmap(roadmap_id))
  WITH CHECK (public.can_edit_roadmap(roadmap_id));

DROP POLICY IF EXISTS "roadmap_node_links_delete" ON public.roadmap_node_links;
CREATE POLICY "roadmap_node_links_delete"
  ON public.roadmap_node_links
  FOR DELETE
  TO authenticated
  USING (public.can_edit_roadmap(roadmap_id));

-- ============================================================================
-- 7. ATOMIC POSTGRES RPC FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.accept_roadmap_invite(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_invite RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_token IS NULL OR char_length(trim(p_token)) = 0 THEN
    RAISE EXCEPTION 'Invalid invite token' USING ERRCODE = '22023';
  END IF;

  SELECT
    i.id,
    i.roadmap_id,
    i.role,
    i.expires_at,
    i.max_uses,
    i.uses_count,
    r.owner_id,
    r.deleted_at
  INTO v_invite
  FROM public.roadmap_invites i
  JOIN public.roadmaps r ON r.id = i.roadmap_id
  WHERE i.token = trim(p_token)
  FOR UPDATE OF i;

  IF NOT FOUND OR v_invite.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Invite link not found or roadmap was removed' USING ERRCODE = 'P0002';
  END IF;

  IF v_invite.expires_at <= now() THEN
    RAISE EXCEPTION 'Invite link has expired' USING ERRCODE = '22023';
  END IF;

  -- Owners already have full access; do not insert them as members or consume a slot.
  IF v_invite.owner_id = v_user_id THEN
    RETURN v_invite.roadmap_id;
  END IF;

  IF v_invite.uses_count >= v_invite.max_uses THEN
    RAISE EXCEPTION 'Invite link has reached its maximum uses' USING ERRCODE = '22023';
  END IF;

  UPDATE public.roadmap_invites
  SET uses_count = uses_count + 1
  WHERE id = v_invite.id;

  INSERT INTO public.roadmap_members (roadmap_id, user_id, role)
  VALUES (v_invite.roadmap_id, v_user_id, v_invite.role)
  ON CONFLICT (roadmap_id, user_id) DO UPDATE
    SET role = CASE
      WHEN public.roadmap_members.role = 'editor' THEN 'editor'
      ELSE EXCLUDED.role
    END;

  RETURN v_invite.roadmap_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.clone_public_roadmap(p_share_slug text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_source RECORD;
  v_new_roadmap_id uuid;
  v_new_slug text;
  v_slug_taken boolean := true;
  v_attempts integer := 0;
  v_node RECORD;
  v_new_node_id uuid;
  v_node_map jsonb := '{}'::jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_share_slug IS NULL OR char_length(trim(p_share_slug)) = 0 THEN
    RAISE EXCEPTION 'Invalid share link' USING ERRCODE = '22023';
  END IF;

  SELECT id, title, description, timeframe_type, target_date
  INTO v_source
  FROM public.roadmaps
  WHERE share_slug = trim(p_share_slug)
    AND is_public = true
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Public roadmap not found' USING ERRCODE = 'P0002';
  END IF;

  -- Generate a unique 10-char URL-safe slug using built-in gen_random_uuid()
  WHILE v_slug_taken LOOP
    v_attempts := v_attempts + 1;
    IF v_attempts > 10 THEN
      RAISE EXCEPTION 'Could not allocate share slug' USING ERRCODE = '23505';
    END IF;
    v_new_slug := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    SELECT EXISTS (
      SELECT 1 FROM public.roadmaps WHERE share_slug = v_new_slug
    ) INTO v_slug_taken;
  END LOOP;

  INSERT INTO public.roadmaps (
    owner_id,
    title,
    description,
    timeframe_type,
    target_date,
    is_public,
    share_slug
  )
  VALUES (
    v_user_id,
    v_source.title,
    v_source.description,
    v_source.timeframe_type,
    v_source.target_date,
    false,
    v_new_slug
  )
  RETURNING id INTO v_new_roadmap_id;

  -- Pass 1: clone all nodes with parent_id = NULL and record old->new UUID map
  FOR v_node IN
    SELECT *
    FROM public.roadmap_nodes
    WHERE roadmap_id = v_source.id
    ORDER BY (parent_id IS NOT NULL), sort_order, created_at
  LOOP
    INSERT INTO public.roadmap_nodes (
      roadmap_id,
      parent_id,
      node_kind,
      branch_side,
      connector_style,
      title,
      status,
      priority,
      due_date,
      notes_md,
      sort_order
    )
    VALUES (
      v_new_roadmap_id,
      NULL,
      v_node.node_kind,
      v_node.branch_side,
      v_node.connector_style,
      v_node.title,
      'pending',
      v_node.priority,
      v_node.due_date,
      v_node.notes_md,
      v_node.sort_order
    )
    RETURNING id INTO v_new_node_id;

    v_node_map := jsonb_set(
      v_node_map,
      ARRAY[v_node.id::text],
      to_jsonb(v_new_node_id::text)
    );
  END LOOP;

  -- Pass 2: restore parent_id references using remapped UUIDs
  FOR v_node IN
    SELECT id, parent_id
    FROM public.roadmap_nodes
    WHERE roadmap_id = v_source.id
      AND parent_id IS NOT NULL
  LOOP
    UPDATE public.roadmap_nodes
    SET parent_id = (v_node_map ->> v_node.parent_id::text)::uuid
    WHERE id = (v_node_map ->> v_node.id::text)::uuid
      AND roadmap_id = v_new_roadmap_id;
  END LOOP;

  -- Clone sub-task checklists (reset completion state for the new owner)
  INSERT INTO public.roadmap_node_tasks (
    node_id,
    roadmap_id,
    title,
    is_completed,
    sort_order
  )
  SELECT
    (v_node_map ->> t.node_id::text)::uuid,
    v_new_roadmap_id,
    t.title,
    false,
    t.sort_order
  FROM public.roadmap_node_tasks t
  WHERE t.roadmap_id = v_source.id
    AND v_node_map ? t.node_id::text;

  -- Clone reference links
  INSERT INTO public.roadmap_node_links (
    node_id,
    roadmap_id,
    title,
    url
  )
  SELECT
    (v_node_map ->> l.node_id::text)::uuid,
    v_new_roadmap_id,
    l.title,
    l.url
  FROM public.roadmap_node_links l
  WHERE l.roadmap_id = v_source.id
    AND v_node_map ? l.node_id::text;

  RETURN v_new_roadmap_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_roadmap_invite(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_roadmap_invite(text) TO authenticated;

REVOKE ALL ON FUNCTION public.clone_public_roadmap(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.clone_public_roadmap(text) TO authenticated;
