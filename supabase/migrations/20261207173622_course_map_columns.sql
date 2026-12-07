-- The planner map (topic) a course was authored for. Every App MCP import must carry it;
-- courses created in the instructor editor have no map and keep NULL.
ALTER TABLE public.courses
  ADD COLUMN map_kind text CHECK (map_kind IN ('skill', 'role', 'ecosystem')),
  ADD COLUMN map_slug text CHECK (map_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(map_slug) <= 120),
  ADD CONSTRAINT courses_map_pair CHECK ((map_kind IS NULL) = (map_slug IS NULL));

COMMENT ON COLUMN public.courses.map_kind IS 'Planner map group (skill, role, ecosystem) the course belongs to.';
COMMENT ON COLUMN public.courses.map_slug IS 'Planner map slug the course belongs to; set once by App MCP import.';

-- A map is recorded once. A later import that names another map is rejected,
-- so a course never moves between maps without an explicit change.
CREATE FUNCTION private.app_course_assign_map(p_course_id text, p_map jsonb, p_write boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_kind text;
  v_slug text;
  v_course public.courses%ROWTYPE;
BEGIN
  IF p_map IS NULL OR jsonb_typeof(p_map) <> 'object' THEN RAISE EXCEPTION 'INVALID_COURSE_MAP'; END IF;
  v_kind := p_map->>'kind';
  v_slug := p_map->>'slug';
  IF v_kind IS NULL OR v_kind NOT IN ('skill', 'role', 'ecosystem') OR v_slug IS NULL
     OR v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(v_slug) > 120
    THEN RAISE EXCEPTION 'INVALID_COURSE_MAP'; END IF;

  SELECT * INTO v_course FROM public.courses WHERE id = p_course_id FOR UPDATE;
  -- Preview of a first import: the course row does not exist yet.
  IF NOT FOUND THEN RETURN; END IF;
  IF v_course.map_slug IS NOT NULL
     AND (v_course.map_kind, v_course.map_slug) IS DISTINCT FROM (v_kind, v_slug)
    THEN RAISE EXCEPTION 'IMPORT_MAP_MISMATCH'
      USING DETAIL = v_course.map_kind || ':' || v_course.map_slug; END IF;
  IF p_write AND v_course.map_slug IS NULL THEN
    UPDATE public.courses SET map_kind = v_kind, map_slug = v_slug WHERE id = p_course_id;
  END IF;
END;
$$;

-- Same signature, grants are kept. The map is applied in the same transaction
-- as the bundle, so a rejected map rolls back the whole import.
CREATE OR REPLACE FUNCTION public.app_course_import(p_id uuid, p_actor uuid, p_payload jsonb, p_expected text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_result jsonb;
BEGIN
  v_result := private.app_course_apply_bundle(p_id, p_actor, p_payload, p_expected);
  PERFORM private.app_course_assign_map((p_payload->>'source_id')::uuid::text, p_payload->'map',
    p_expected IS NOT NULL AND v_result->>'state' = 'imported');
  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION private.app_course_assign_map(text, jsonb, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.app_course_assign_map(text, jsonb, boolean) TO service_role;
