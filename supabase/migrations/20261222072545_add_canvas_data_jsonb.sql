-- PathTree Sketch Canvas v2 — Phase 1 (Expand-and-Contract)
-- Adds `canvas_data jsonb` and `last_edited_by uuid` to `public.roadmaps`,
-- backfills existing relational roadmap_nodes/tasks/links cleanly, adds the
-- single-query `save_roadmap_canvas` atomic RPC with collaborator-only soft
-- conflict detection, and updates `clone_public_roadmap` to copy `canvas_data`.
--
-- Gate 2 safety: does NOT drop `roadmap_nodes`, `roadmap_node_tasks`, or
-- `roadmap_node_links` in this migration.

-- ============================================================================
-- 1. ADD COLUMNS & SHAPE CONSTRAINT
-- ============================================================================
ALTER TABLE public.roadmaps
  ADD COLUMN IF NOT EXISTS canvas_data jsonb NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb;

ALTER TABLE public.roadmaps
  ADD COLUMN IF NOT EXISTS last_edited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'roadmaps_canvas_data_shape_check'
      AND conrelid = 'public.roadmaps'::regclass
  ) THEN
    ALTER TABLE public.roadmaps
      ADD CONSTRAINT roadmaps_canvas_data_shape_check
      CHECK (
        jsonb_typeof(canvas_data) = 'object'
        AND jsonb_typeof(canvas_data -> 'nodes') = 'array'
        AND jsonb_typeof(canvas_data -> 'edges') = 'array'
      );
  END IF;
END;
$$;

-- ============================================================================
-- 2. BACKFILL EXISTING RELATIONAL NODES / TASKS / LINKS INTO canvas_data
-- ============================================================================
DO $$
DECLARE
  v_roadmap RECORD;
  v_ms RECORD;
  v_branch RECORD;
  v_nodes jsonb;
  v_edges jsonb;
  v_tasks jsonb;
  v_links jsonb;
  v_ms_index integer;
  v_prev_ms_id uuid;
  v_left_idx integer;
  v_right_idx integer;
  v_ms_y numeric;
  v_branch_y numeric;
  v_color text;
BEGIN
  FOR v_roadmap IN
    SELECT r.id
    FROM public.roadmaps r
    WHERE r.canvas_data = '{"nodes":[],"edges":[]}'::jsonb
      AND EXISTS (
        SELECT 1 FROM public.roadmap_nodes n WHERE n.roadmap_id = r.id
      )
  LOOP
    v_nodes := '[]'::jsonb;
    v_edges := '[]'::jsonb;
    v_ms_index := 0;
    v_prev_ms_id := NULL;

    FOR v_ms IN
      SELECT *
      FROM public.roadmap_nodes
      WHERE roadmap_id = v_roadmap.id
        AND parent_id IS NULL
      ORDER BY sort_order, created_at, id
    LOOP
      v_ms_y := v_ms_index * 190;
      v_color := CASE v_ms.priority
        WHEN 'alternative' THEN 'butter'
        WHEN 'anytime' THEN 'sky'
        ELSE 'cream'
      END;

      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'id', t.id::text,
            'title', t.title,
            'isCompleted', t.is_completed
          )
          ORDER BY t.sort_order, t.created_at, t.id
        ),
        '[]'::jsonb
      )
      INTO v_tasks
      FROM public.roadmap_node_tasks t
      WHERE t.node_id = v_ms.id
        AND t.roadmap_id = v_roadmap.id;

      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'id', l.id::text,
            'title', l.title,
            'url', l.url
          )
          ORDER BY l.created_at, l.id
        ),
        '[]'::jsonb
      )
      INTO v_links
      FROM public.roadmap_node_links l
      WHERE l.node_id = v_ms.id
        AND l.roadmap_id = v_roadmap.id;

      v_nodes := v_nodes || jsonb_build_array(
        jsonb_build_object(
          'id', v_ms.id::text,
          'type', 'sketch',
          'position', jsonb_build_object('x', 0, 'y', v_ms_y),
          'data', jsonb_build_object(
            'title', v_ms.title,
            'status', v_ms.status,
            'priority', v_ms.priority,
            'color', v_color,
            'dueDate', CASE WHEN v_ms.due_date IS NULL THEN NULL ELSE v_ms.due_date::text END,
            'notesMd', v_ms.notes_md,
            'tasks', v_tasks,
            'links', v_links,
            'isMilestone', true
          )
        )
      );

      IF v_prev_ms_id IS NOT NULL THEN
        v_edges := v_edges || jsonb_build_array(
          jsonb_build_object(
            'id', 'e-' || v_prev_ms_id::text || '-' || v_ms.id::text,
            'source', v_prev_ms_id::text,
            'target', v_ms.id::text,
            'sourceHandle', 'bottom',
            'targetHandle', 'top',
            'type', 'sketch',
            'data', jsonb_build_object('style', 'solid')
          )
        );
      END IF;

      v_left_idx := 0;
      v_right_idx := 0;

      FOR v_branch IN
        SELECT *
        FROM public.roadmap_nodes
        WHERE roadmap_id = v_roadmap.id
          AND parent_id = v_ms.id
        ORDER BY sort_order, created_at, id
      LOOP
        v_color := CASE v_branch.priority
          WHEN 'alternative' THEN 'butter'
          WHEN 'anytime' THEN 'sky'
          ELSE 'mint'
        END;

        IF v_branch.branch_side = 'left' THEN
          v_branch_y := v_ms_y + (v_left_idx * 120);
          v_left_idx := v_left_idx + 1;
        ELSE
          v_branch_y := v_ms_y + (v_right_idx * 120);
          v_right_idx := v_right_idx + 1;
        END IF;

        SELECT COALESCE(
          jsonb_agg(
            jsonb_build_object(
              'id', t.id::text,
              'title', t.title,
              'isCompleted', t.is_completed
            )
            ORDER BY t.sort_order, t.created_at, t.id
          ),
          '[]'::jsonb
        )
        INTO v_tasks
        FROM public.roadmap_node_tasks t
        WHERE t.node_id = v_branch.id
          AND t.roadmap_id = v_roadmap.id;

        SELECT COALESCE(
          jsonb_agg(
            jsonb_build_object(
              'id', l.id::text,
              'title', l.title,
              'url', l.url
            )
            ORDER BY l.created_at, l.id
          ),
          '[]'::jsonb
        )
        INTO v_links
        FROM public.roadmap_node_links l
        WHERE l.node_id = v_branch.id
          AND l.roadmap_id = v_roadmap.id;

        v_nodes := v_nodes || jsonb_build_array(
          jsonb_build_object(
            'id', v_branch.id::text,
            'type', 'sketch',
            'position', jsonb_build_object(
              'x', CASE WHEN v_branch.branch_side = 'left' THEN -340 ELSE 340 END,
              'y', v_branch_y
            ),
            'data', jsonb_build_object(
              'title', v_branch.title,
              'status', v_branch.status,
              'priority', v_branch.priority,
              'color', v_color,
              'dueDate', CASE WHEN v_branch.due_date IS NULL THEN NULL ELSE v_branch.due_date::text END,
              'notesMd', v_branch.notes_md,
              'tasks', v_tasks,
              'links', v_links,
              'isMilestone', false
            )
          )
        );

        v_edges := v_edges || jsonb_build_array(
          jsonb_build_object(
            'id', 'e-' || v_ms.id::text || '-' || v_branch.id::text,
            'source', v_ms.id::text,
            'target', v_branch.id::text,
            'sourceHandle', CASE WHEN v_branch.branch_side = 'left' THEN 'left' ELSE 'right' END,
            'targetHandle', CASE WHEN v_branch.branch_side = 'left' THEN 'right' ELSE 'left' END,
            'type', 'sketch',
            'data', jsonb_build_object('style', v_branch.connector_style)
          )
        );
      END LOOP;

      v_prev_ms_id := v_ms.id;
      v_ms_index := v_ms_index + 1;
    END LOOP;

    UPDATE public.roadmaps
    SET canvas_data = jsonb_build_object('nodes', v_nodes, 'edges', v_edges)
    WHERE id = v_roadmap.id;
  END LOOP;
END;
$$;

-- ============================================================================
-- 3. SINGLE-QUERY ATOMIC CANVAS SAVE RPC (NO SELF-COLLISION)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.save_roadmap_canvas(
  p_roadmap_id uuid,
  p_canvas_data jsonb,
  p_expected_updated_at timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_row RECORD;
  v_new_updated_at timestamptz;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_canvas_data IS NULL
     OR jsonb_typeof(p_canvas_data) <> 'object'
     OR jsonb_typeof(p_canvas_data -> 'nodes') <> 'array'
     OR jsonb_typeof(p_canvas_data -> 'edges') <> 'array'
  THEN
    RAISE EXCEPTION 'Invalid canvas_data payload' USING ERRCODE = '22023';
  END IF;

  IF NOT public.can_edit_roadmap(p_roadmap_id) THEN
    RAISE EXCEPTION 'You do not have permission to edit this roadmap' USING ERRCODE = '42501';
  END IF;

  SELECT id, updated_at, last_edited_by
  INTO v_row
  FROM public.roadmaps
  WHERE id = p_roadmap_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Roadmap not found' USING ERRCODE = 'P0002';
  END IF;

  -- Soft conflict check: only trigger when a *different* collaborator saved more recently.
  IF p_expected_updated_at IS NOT NULL
     AND v_row.last_edited_by IS NOT NULL
     AND v_row.last_edited_by <> v_user_id
     AND v_row.updated_at > p_expected_updated_at
  THEN
    RETURN jsonb_build_object(
      'status', 'conflict',
      'updated_at', v_row.updated_at,
      'last_edited_by', v_row.last_edited_by
    );
  END IF;

  UPDATE public.roadmaps
  SET canvas_data = p_canvas_data,
      last_edited_by = v_user_id,
      updated_at = now()
  WHERE id = p_roadmap_id
  RETURNING updated_at INTO v_new_updated_at;

  RETURN jsonb_build_object(
    'status', 'ok',
    'updated_at', v_new_updated_at,
    'last_edited_by', v_user_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_roadmap_canvas(uuid, jsonb, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_roadmap_canvas(uuid, jsonb, timestamptz) TO authenticated;

-- ============================================================================
-- 4. UPDATE clone_public_roadmap TO ALSO COPY canvas_data (STATUS RESET)
-- ============================================================================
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
  v_cloned_nodes jsonb := '[]'::jsonb;
  v_cloned_canvas jsonb;
  v_src_node jsonb;
  v_src_tasks jsonb;
  v_reset_tasks jsonb;
  v_task jsonb;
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

  SELECT id, title, description, timeframe_type, target_date, canvas_data
  INTO v_source
  FROM public.roadmaps
  WHERE share_slug = trim(p_share_slug)
    AND is_public = true
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Public roadmap not found' USING ERRCODE = 'P0002';
  END IF;

  -- Reset status & checklist completion in cloned canvas_data
  FOR v_src_node IN
    SELECT elem FROM jsonb_array_elements(COALESCE(v_source.canvas_data -> 'nodes', '[]'::jsonb)) AS elem
  LOOP
    v_src_tasks := COALESCE(v_src_node -> 'data' -> 'tasks', '[]'::jsonb);
    v_reset_tasks := '[]'::jsonb;
    FOR v_task IN SELECT t FROM jsonb_array_elements(v_src_tasks) AS t LOOP
      v_reset_tasks := v_reset_tasks || jsonb_build_array(
        jsonb_set(v_task, '{isCompleted}', 'false'::jsonb, true)
      );
    END LOOP;

    v_cloned_nodes := v_cloned_nodes || jsonb_build_array(
      jsonb_set(
        jsonb_set(v_src_node, '{data,status}', '"pending"'::jsonb, true),
        '{data,tasks}',
        v_reset_tasks,
        true
      )
    );
  END LOOP;

  v_cloned_canvas := jsonb_build_object(
    'nodes', v_cloned_nodes,
    'edges', COALESCE(v_source.canvas_data -> 'edges', '[]'::jsonb)
  );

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
    share_slug,
    canvas_data,
    last_edited_by
  )
  VALUES (
    v_user_id,
    v_source.title,
    v_source.description,
    v_source.timeframe_type,
    v_source.target_date,
    false,
    v_new_slug,
    v_cloned_canvas,
    v_user_id
  )
  RETURNING id INTO v_new_roadmap_id;

  -- Preserve legacy relational clone during expand-and-contract window
  FOR v_node IN
    SELECT *
    FROM public.roadmap_nodes
    WHERE roadmap_id = v_source.id
    ORDER BY (parent_id IS NOT NULL), sort_order, created_at
  LOOP
    INSERT INTO public.roadmap_nodes (
      roadmap_id, parent_id, node_kind, branch_side, connector_style,
      title, status, priority, due_date, notes_md, sort_order
    )
    VALUES (
      v_new_roadmap_id, NULL, v_node.node_kind, v_node.branch_side, v_node.connector_style,
      v_node.title, 'pending', v_node.priority, v_node.due_date, v_node.notes_md, v_node.sort_order
    )
    RETURNING id INTO v_new_node_id;

    v_node_map := jsonb_set(v_node_map, ARRAY[v_node.id::text], to_jsonb(v_new_node_id::text));
  END LOOP;

  FOR v_node IN
    SELECT id, parent_id FROM public.roadmap_nodes
    WHERE roadmap_id = v_source.id AND parent_id IS NOT NULL
  LOOP
    UPDATE public.roadmap_nodes
    SET parent_id = (v_node_map ->> v_node.parent_id::text)::uuid
    WHERE id = (v_node_map ->> v_node.id::text)::uuid
      AND roadmap_id = v_new_roadmap_id;
  END LOOP;

  INSERT INTO public.roadmap_node_tasks (node_id, roadmap_id, title, is_completed, sort_order)
  SELECT (v_node_map ->> t.node_id::text)::uuid, v_new_roadmap_id, t.title, false, t.sort_order
  FROM public.roadmap_node_tasks t
  WHERE t.roadmap_id = v_source.id AND v_node_map ? t.node_id::text;

  INSERT INTO public.roadmap_node_links (node_id, roadmap_id, title, url)
  SELECT (v_node_map ->> l.node_id::text)::uuid, v_new_roadmap_id, l.title, l.url
  FROM public.roadmap_node_links l
  WHERE l.roadmap_id = v_source.id AND v_node_map ? l.node_id::text;

  RETURN v_new_roadmap_id;
END;
$$;

REVOKE ALL ON FUNCTION public.clone_public_roadmap(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clone_public_roadmap(text) TO authenticated;
