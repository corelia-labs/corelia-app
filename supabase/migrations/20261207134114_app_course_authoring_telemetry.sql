-- Admin-only operational telemetry for local course-authoring runs and App MCP boundary errors.
-- Kept separate from public.courses / course_lessons so domain data and editor diffs remain clean.

CREATE TABLE public.app_course_authoring_reports (
  id uuid PRIMARY KEY,
  source_id uuid NULL,
  course_slug text NULL CHECK (course_slug IS NULL OR length(btrim(course_slug)) BETWEEN 1 AND 160),
  actor uuid NOT NULL REFERENCES public.profiles(id),
  import_id uuid NULL REFERENCES public.app_course_imports(id) ON DELETE SET NULL,
  trigger text NOT NULL CHECK (trigger IN (
    'step_halted', 'phase_done', 'push_blocked', 'push_ok', 'mcp_error', 'manual_sync'
  )),
  status text NOT NULL CHECK (status IN ('ok', 'needs_attention', 'failed')),
  phase_id text NULL CHECK (phase_id IS NULL OR length(phase_id) <= 120),
  skill_version text NOT NULL DEFAULT 'unknown' CHECK (length(btrim(skill_version)) BETWEEN 1 AND 80),
  halted_reason text NULL CHECK (halted_reason IS NULL OR length(halted_reason) <= 500),
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(metrics) = 'object' AND octet_length(metrics::text) <= 8192),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_course_authoring_reports_slug_required
    CHECK (course_slug IS NOT NULL OR trigger = 'mcp_error')
);

CREATE INDEX app_course_authoring_reports_source_created_idx
  ON public.app_course_authoring_reports (source_id, created_at DESC)
  WHERE source_id IS NOT NULL;
CREATE INDEX app_course_authoring_reports_slug_created_idx
  ON public.app_course_authoring_reports (course_slug, created_at DESC)
  WHERE course_slug IS NOT NULL;
CREATE INDEX app_course_authoring_reports_skill_version_idx
  ON public.app_course_authoring_reports (skill_version, created_at DESC);
CREATE INDEX app_course_authoring_reports_trigger_status_idx
  ON public.app_course_authoring_reports (trigger, status, created_at DESC);

CREATE TABLE public.app_course_authoring_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.app_course_authoring_reports(id) ON DELETE CASCADE,
  source_id uuid NULL,
  course_slug text NULL CHECK (course_slug IS NULL OR length(btrim(course_slug)) BETWEEN 1 AND 160),
  phase_id text NULL CHECK (phase_id IS NULL OR length(phase_id) <= 120),
  lesson_id text NULL CHECK (lesson_id IS NULL OR length(lesson_id) <= 120),
  severity text NOT NULL CHECK (severity IN ('bug', 'suspect', 'warning')),
  origin text NOT NULL CHECK (origin IN ('mcp_validator', 'cli_run_log', 'cli_quality_gate', 'review_gate')),
  code text NOT NULL CHECK (code ~ '^[A-Z][A-Z0-9_]{1,63}$'),
  fingerprint text NOT NULL CHECK (length(btrim(fingerprint)) BETWEEN 1 AND 200),
  summary text NOT NULL CHECK (length(btrim(summary)) BETWEEN 1 AND 300),
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(evidence) = 'object' AND octet_length(evidence::text) <= 1024),
  triage_status text NOT NULL DEFAULT 'open'
    CHECK (triage_status IN ('open', 'investigating', 'resolved', 'wont_fix')),
  triage_note text NOT NULL DEFAULT '' CHECK (length(triage_note) <= 2000),
  resolved_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_course_authoring_flags_resolved_time
    CHECK ((triage_status IN ('resolved', 'wont_fix')) = (resolved_at IS NOT NULL))
);

CREATE INDEX app_course_authoring_flags_fingerprint_triage_idx
  ON public.app_course_authoring_flags (fingerprint, triage_status, created_at DESC);
CREATE INDEX app_course_authoring_flags_source_triage_idx
  ON public.app_course_authoring_flags (source_id, triage_status)
  WHERE source_id IS NOT NULL;
CREATE INDEX app_course_authoring_flags_severity_triage_idx
  ON public.app_course_authoring_flags (severity, triage_status, created_at DESC);
CREATE INDEX app_course_authoring_flags_report_idx
  ON public.app_course_authoring_flags (report_id);

ALTER TABLE public.app_course_authoring_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_course_authoring_flags ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.app_course_authoring_reports, public.app_course_authoring_flags
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.app_course_authoring_reports, public.app_course_authoring_flags
  TO authenticated;
GRANT ALL ON public.app_course_authoring_reports, public.app_course_authoring_flags
  TO service_role;

CREATE POLICY app_course_authoring_reports_admin_select
  ON public.app_course_authoring_reports
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
    )
  );

CREATE POLICY app_course_authoring_flags_admin_select
  ON public.app_course_authoring_flags
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
    )
  );
