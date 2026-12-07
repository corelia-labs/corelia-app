BEGIN;

DO $$
DECLARE
  admin_id uuid := gen_random_uuid();
  learner_id uuid := gen_random_uuid();
  report_pre_import uuid := gen_random_uuid();
  report_mcp_error uuid := gen_random_uuid();
  source_uuid uuid := gen_random_uuid();
  cnt integer;
BEGIN
  INSERT INTO auth.users (id, email) VALUES
    (admin_id, 'telemetry-admin@corelia.local'),
    (learner_id, 'telemetry-learner@corelia.local');
  UPDATE public.profiles SET role = 'admin' WHERE id = admin_id;

  -- Pre-import failure: source_id IS NULL is allowed when course_slug is present.
  INSERT INTO public.app_course_authoring_reports (
    id, source_id, course_slug, actor, trigger, status, skill_version, halted_reason, metrics
  ) VALUES (
    report_pre_import, NULL, 'pre-import-course', admin_id, 'step_halted', 'failed',
    'abc1234', 'HALTED at brief', '{"total_tokens": 1200}'::jsonb
  );

  -- App MCP prepare failure: course_slug IS NULL is allowed only for trigger = 'mcp_error'.
  INSERT INTO public.app_course_authoring_reports (
    id, source_id, course_slug, actor, trigger, status, skill_version, halted_reason
  ) VALUES (
    report_mcp_error, source_uuid, NULL, admin_id, 'mcp_error', 'failed',
    'server', 'IMPORT_UPLOAD_UNAVAILABLE'
  );

  INSERT INTO public.app_course_authoring_flags (
    report_id, source_id, course_slug, phase_id, lesson_id, severity, origin, code, fingerprint, summary, evidence
  ) VALUES (
    report_pre_import, NULL, 'pre-import-course', 'p1', 'L1-1', 'bug', 'cli_run_log',
    'STEP_ERROR', 'cli_run_log:STEP_ERROR:schema:lesson', 'Lesson schema validation failed',
    '{"error_kind": "schema"}'::jsonb
  );

  -- course_slug IS NULL must be rejected when trigger <> 'mcp_error'.
  BEGIN
    INSERT INTO public.app_course_authoring_reports (
      id, source_id, course_slug, actor, trigger, status
    ) VALUES (
      gen_random_uuid(), NULL, NULL, admin_id, 'step_halted', 'failed'
    );
    RAISE EXCEPTION 'Expected course_slug constraint failure';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- Oversized metrics (> 8192 bytes) must be rejected.
  BEGIN
    INSERT INTO public.app_course_authoring_reports (
      id, source_id, course_slug, actor, trigger, status, metrics
    ) VALUES (
      gen_random_uuid(), NULL, 'oversize-metrics', admin_id, 'phase_done', 'ok',
      jsonb_build_object('blob', repeat('x', 8200))
    );
    RAISE EXCEPTION 'Expected metrics size constraint failure';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- Oversized evidence (> 1024 bytes) must be rejected.
  BEGIN
    INSERT INTO public.app_course_authoring_flags (
      report_id, course_slug, severity, origin, code, fingerprint, summary, evidence
    ) VALUES (
      report_pre_import, 'pre-import-course', 'suspect', 'cli_run_log',
      'HIGH_RETRY_LESSON', 'cli_run_log:HIGH_RETRY_LESSON', 'Too many retries',
      jsonb_build_object('blob', repeat('y', 1050))
    );
    RAISE EXCEPTION 'Expected evidence size constraint failure';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- resolved_at invariant: resolved status requires resolved_at IS NOT NULL.
  BEGIN
    INSERT INTO public.app_course_authoring_flags (
      report_id, course_slug, severity, origin, code, fingerprint, summary, triage_status, resolved_at
    ) VALUES (
      report_pre_import, 'pre-import-course', 'warning', 'cli_run_log',
      'PROVIDER_FALLBACK_USED', 'cli_run_log:PROVIDER_FALLBACK_USED', 'Fallback used',
      'resolved', NULL
    );
    RAISE EXCEPTION 'Expected resolved_at constraint failure';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- Non-admin authenticated user cannot read or write telemetry tables.
  PERFORM set_config('request.jwt.claim.sub', learner_id::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO cnt FROM public.app_course_authoring_reports;
  IF cnt <> 0 THEN RAISE EXCEPTION 'Non-admin saw % reports', cnt; END IF;
  SELECT count(*) INTO cnt FROM public.app_course_authoring_flags;
  IF cnt <> 0 THEN RAISE EXCEPTION 'Non-admin saw % flags', cnt; END IF;

  BEGIN
    INSERT INTO public.app_course_authoring_reports (
      id, course_slug, actor, trigger, status
    ) VALUES (
      gen_random_uuid(), 'unauthorized', learner_id, 'manual_sync', 'ok'
    );
    RAISE EXCEPTION 'Non-admin inserted report';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Admin authenticated user can SELECT, but still cannot INSERT/UPDATE/DELETE directly.
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', admin_id::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO cnt FROM public.app_course_authoring_reports
   WHERE id IN (report_pre_import, report_mcp_error);
  IF cnt <> 2 THEN RAISE EXCEPTION 'Admin expected 2 reports, got %', cnt; END IF;
  SELECT count(*) INTO cnt FROM public.app_course_authoring_flags
   WHERE report_id = report_pre_import;
  IF cnt <> 1 THEN RAISE EXCEPTION 'Admin expected 1 flag, got %', cnt; END IF;

  BEGIN
    DELETE FROM public.app_course_authoring_reports WHERE id = report_pre_import;
    RAISE EXCEPTION 'Authenticated admin deleted report directly';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Anon role cannot read or insert telemetry tables.
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claim.role', 'anon', true);
  SET LOCAL ROLE anon;

  BEGIN
    PERFORM count(*) FROM public.app_course_authoring_reports;
    RAISE EXCEPTION 'Anon selected reports';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.app_course_authoring_reports (
      id, course_slug, actor, trigger, status
    ) VALUES (
      gen_random_uuid(), 'anon-insert', admin_id, 'manual_sync', 'ok'
    );
    RAISE EXCEPTION 'Anon inserted report';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  RESET ROLE;

  -- Enum & check constraints reject invalid values.
  BEGIN
    INSERT INTO public.app_course_authoring_reports (
      id, course_slug, actor, trigger, status
    ) VALUES (gen_random_uuid(), 'bad-trigger', admin_id, 'bad_trigger', 'ok');
    RAISE EXCEPTION 'Expected invalid trigger check_violation';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.app_course_authoring_reports (
      id, course_slug, actor, trigger, status
    ) VALUES (gen_random_uuid(), 'bad-status', admin_id, 'phase_done', 'unknown_status');
    RAISE EXCEPTION 'Expected invalid status check_violation';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.app_course_authoring_flags (
      report_id, course_slug, severity, origin, code, fingerprint, summary
    ) VALUES (
      report_pre_import, 'pre-import-course', 'critical', 'cli_run_log', 'STEP_ERROR', 'fp', 'bad severity'
    );
    RAISE EXCEPTION 'Expected invalid severity check_violation';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.app_course_authoring_flags (
      report_id, course_slug, severity, origin, code, fingerprint, summary
    ) VALUES (
      report_pre_import, 'pre-import-course', 'bug', 'unknown_origin', 'STEP_ERROR', 'fp', 'bad origin'
    );
    RAISE EXCEPTION 'Expected invalid origin check_violation';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.app_course_authoring_flags (
      report_id, course_slug, severity, origin, code, fingerprint, summary
    ) VALUES (
      report_pre_import, 'pre-import-course', 'bug', 'cli_run_log', 'lowercase_code', 'fp', 'bad code'
    );
    RAISE EXCEPTION 'Expected invalid code check_violation';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.app_course_authoring_flags (
      report_id, course_slug, severity, origin, code, fingerprint, summary
    ) VALUES (
      report_pre_import, 'pre-import-course', 'bug', 'cli_run_log', 'STEP_ERROR', 'fp', '   '
    );
    RAISE EXCEPTION 'Expected blank summary check_violation';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.app_course_authoring_flags (
      report_id, course_slug, severity, origin, code, fingerprint, summary, triage_status, resolved_at
    ) VALUES (
      report_pre_import, 'pre-import-course', 'bug', 'cli_run_log', 'STEP_ERROR', 'fp', 'open with timestamp', 'open', now()
    );
    RAISE EXCEPTION 'Expected resolved_at check_violation for open status';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- ON DELETE SET NULL on import_id and ON DELETE CASCADE on report_id.
  DECLARE
    imp_id uuid := gen_random_uuid();
    linked_report uuid := gen_random_uuid();
    child_cnt integer;
    kept_import_id uuid;
  BEGIN
    INSERT INTO public.app_course_imports (id, actor, digest, bytes)
    VALUES (imp_id, admin_id, repeat('e', 64), 42);

    INSERT INTO public.app_course_authoring_reports (
      id, source_id, course_slug, actor, import_id, trigger, status
    ) VALUES (
      linked_report, source_uuid, 'cascade-check', admin_id, imp_id, 'push_ok', 'ok'
    );

    INSERT INTO public.app_course_authoring_flags (
      report_id, source_id, course_slug, severity, origin, code, fingerprint, summary
    ) VALUES (
      linked_report, source_uuid, 'cascade-check', 'warning', 'cli_run_log', 'PROVIDER_FALLBACK_USED', 'fp', 'Cascade flag'
    );

    DELETE FROM public.app_course_imports WHERE id = imp_id;
    SELECT import_id INTO kept_import_id FROM public.app_course_authoring_reports WHERE id = linked_report;
    IF kept_import_id IS NOT NULL THEN
      RAISE EXCEPTION 'Expected import_id to be set NULL after import deletion, got %', kept_import_id;
    END IF;

    DELETE FROM public.app_course_authoring_reports WHERE id = linked_report;
    SELECT count(*) INTO child_cnt FROM public.app_course_authoring_flags WHERE report_id = linked_report;
    IF child_cnt <> 0 THEN
      RAISE EXCEPTION 'Expected cascade delete of flags, remaining %', child_cnt;
    END IF;
  END;
END;
$$;

ROLLBACK;
