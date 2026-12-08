BEGIN;

DO $$
DECLARE
  actor_id uuid := gen_random_uuid();
  source_uuid uuid := gen_random_uuid();
  legacy_uuid uuid := gen_random_uuid();
  imports uuid[] := ARRAY[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(),
    gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  base jsonb;
  payload jsonb;
  preview jsonb;
  bad jsonb;
  token text;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (actor_id, 'course-map@corelia.local');
  UPDATE public.profiles SET role = 'admin' WHERE id = actor_id;
  INSERT INTO public.app_course_imports (id, actor, digest, bytes)
    SELECT id, actor_id, md5(id::text) || md5(ord::text), 1 FROM unnest(imports) WITH ORDINALITY AS i(id, ord);

  base := jsonb_build_object('primary_locale', 'en', 'course', '{"title":"Map course"}'::jsonb,
    'stuck_lessons', '[]'::jsonb, 'course_locales', '[]'::jsonb,
    'section_locales', '[]'::jsonb, 'lesson_locales', '[]'::jsonb,
    'phases', jsonb_build_array(jsonb_build_object('id','p1','digest',repeat('c',64),
      'sections','[{"id":"s1","sort_order":0,"data":{"title":"Section"}}]'::jsonb,
      'lessons','[{"id":"L1","section_id":"s1","sort_order":0,"published":true,"data":{"title":"Lesson"}}]'::jsonb,
      'questions','[]'::jsonb)));

  -- 1. First import: preview writes nothing, commit records the map outside course data.
  payload := base || jsonb_build_object('source_id', source_uuid, 'slug', 'course-map-test',
    'map', '{"kind":"skill","slug":"react"}'::jsonb);
  preview := public.app_course_import(imports[1], actor_id, payload);
  IF EXISTS (SELECT FROM public.courses WHERE id = source_uuid::text)
    THEN RAISE EXCEPTION 'Preview created the course'; END IF;
  PERFORM public.app_course_import(imports[1], actor_id, payload, preview->>'preview_token');
  IF (SELECT (map_kind, map_slug) IS DISTINCT FROM ('skill'::text, 'react'::text)
      FROM public.courses WHERE id = source_uuid::text)
    THEN RAISE EXCEPTION 'Commit did not record the map'; END IF;
  IF (SELECT data ? 'map' FROM public.courses WHERE id = source_uuid::text)
    THEN RAISE EXCEPTION 'Map leaked into course data'; END IF;

  -- 2. Another map is rejected in preview and commit, and the stored map is unchanged.
  bad := jsonb_set(payload, '{map}', '{"kind":"skill","slug":"react-native"}');
  preview := public.app_course_import(imports[2], actor_id, payload);
  FOREACH token IN ARRAY ARRAY[NULL::text, preview->>'preview_token'] LOOP
    BEGIN
      PERFORM public.app_course_import(imports[2], actor_id, bad, token);
      RAISE EXCEPTION 'Different map accepted (token=%)', token;
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'IMPORT_MAP_MISMATCH' THEN RAISE; END IF;
    END;
  END LOOP;
  IF (SELECT result IS NOT NULL FROM public.app_course_imports WHERE id = imports[2])
    THEN RAISE EXCEPTION 'Rejected map import stored a result'; END IF;

  -- 3. The same map re-imports without changing the stored map.
  PERFORM public.app_course_import(imports[2], actor_id, payload, preview->>'preview_token');
  IF (SELECT map_slug FROM public.courses WHERE id = source_uuid::text) <> 'react'
    THEN RAISE EXCEPTION 'Re-import changed the stored map'; END IF;

  -- 4. Missing or malformed maps are rejected in preview and commit.
  preview := public.app_course_import(imports[3], actor_id, payload);
  FOREACH bad IN ARRAY ARRAY['{"kind":"track","slug":"react"}'::jsonb, '{"kind":"skill","slug":"React"}'::jsonb,
      '{"kind":"skill"}'::jsonb, '"react"'::jsonb, 'null'::jsonb, NULL] LOOP
    BEGIN
      PERFORM public.app_course_import(imports[3], actor_id,
        CASE WHEN bad IS NULL THEN payload - 'map' ELSE jsonb_set(payload, '{map}', bad) END,
        preview->>'preview_token');
      RAISE EXCEPTION 'Malformed map accepted: %', bad;
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'INVALID_COURSE_MAP' THEN RAISE; END IF;
    END;
  END LOOP;

  IF (SELECT result IS NOT NULL FROM public.app_course_imports WHERE id = imports[3])
    THEN RAISE EXCEPTION 'Rejected map import stored a result'; END IF;

  -- 5. A course stored before map columns existed (map NULL) gains one on a later import.
  payload := base || jsonb_build_object('source_id', legacy_uuid, 'slug', 'course-map-legacy',
    'map', '{"kind":"role","slug":"backend"}'::jsonb);
  preview := public.app_course_import(imports[5], actor_id, payload);
  PERFORM public.app_course_import(imports[5], actor_id, payload, preview->>'preview_token');
  UPDATE public.courses SET map_kind = NULL, map_slug = NULL WHERE id = legacy_uuid::text;
  payload := payload || '{"map":{"kind":"ecosystem","slug":"solana"}}'::jsonb;
  preview := public.app_course_import(imports[6], actor_id, payload);
  PERFORM public.app_course_import(imports[6], actor_id, payload, preview->>'preview_token');
  IF (SELECT (map_kind, map_slug) IS DISTINCT FROM ('ecosystem'::text, 'solana'::text)
      FROM public.courses WHERE id = legacy_uuid::text)
    THEN RAISE EXCEPTION 'Later import did not record the map'; END IF;

  -- 6. Column constraints hold for direct writes.
  BEGIN
    UPDATE public.courses SET map_kind = NULL WHERE id = legacy_uuid::text;
    RAISE EXCEPTION 'Half-set map accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.courses SET map_kind = 'track' WHERE id = legacy_uuid::text;
    RAISE EXCEPTION 'Unknown map kind accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
