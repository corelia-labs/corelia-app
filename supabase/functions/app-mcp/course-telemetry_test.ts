import assert from "node:assert/strict";
import {
  MAX_EVIDENCE_BYTES,
  MAX_FLAGS,
  MAX_METRICS_BYTES,
  MAX_TELEMETRY_BYTES,
  extractMcpErrorCode,
  recordMcpErrorTelemetry,
  recordMcpSuccessFlags,
  recordTelemetryReport,
  registerCourseTelemetry,
} from "./course-telemetry.ts";

const actorA = "10000000-0000-4000-8000-000000000010";
const actorB = "10000000-0000-4000-8000-000000000020";
const sourceId = "10000000-0000-4000-8000-000000000030";

function createTelemetryDb(options: {
  failReportInsert?: boolean;
  failFlagsInsert?: boolean;
  simulateRaceForActor?: string;
} = {}) {
  const reports: Record<string, unknown>[] = [];
  const flags: Record<string, unknown>[] = [];
  let selectCalls = 0;

  const db = {
    from(table: string) {
      if (table === "app_course_authoring_reports") {
        return {
          select() {
            return {
              eq(_col: string, value: string) {
                return {
                  maybeSingle() {
                    selectCalls++;
                    if (options.simulateRaceForActor && selectCalls === 1) {
                      return { data: null, error: null };
                    }
                    if (options.simulateRaceForActor && selectCalls >= 2) {
                      return { data: { id: value, actor: options.simulateRaceForActor }, error: null };
                    }
                    const row = reports.find((r) => r.id === value) ?? null;
                    return { data: row ? { id: row.id, actor: row.actor } : null, error: null };
                  },
                };
              },
            };
          },
          insert(row: Record<string, unknown>) {
            if (options.failReportInsert) {
              return { error: { message: "telemetry DB down" } };
            }
            if (options.simulateRaceForActor || reports.some((r) => r.id === row.id)) {
              return { error: { code: "23505", message: "duplicate key" } };
            }
            reports.push(row);
            return { error: null };
          },
        };
      }
      if (table === "app_course_authoring_flags") {
        return {
          insert(rows: Record<string, unknown>[]) {
            if (options.failFlagsInsert) {
              return { error: { message: "flags insert failed" } };
            }
            flags.push(...rows);
            return { error: null };
          },
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  };

  return { db, reports, flags };
}

function registerTool(db: ReturnType<typeof createTelemetryDb>["db"], actor = actorA) {
  type Tool = (args: unknown) => Promise<{ content: { text: string }[] }>;
  const tools = new Map<string, Tool>();
  const server = { registerTool: (name: string, _config: unknown, fn: Tool) => tools.set(name, fn) };
  registerCourseTelemetry(
    server as unknown as Parameters<typeof registerCourseTelemetry>[0],
    db as unknown as Parameters<typeof registerCourseTelemetry>[1],
    actor,
  );
  const reportTool = tools.get("app_report_course_telemetry")!;
  return async (args: unknown) => JSON.parse((await reportTool(args)).content[0].text);
}

function sampleReport(overrides: Record<string, unknown> = {}) {
  return {
    report_id: "20000000-0000-4000-8000-000000000001",
    source_id: sourceId,
    course_slug: "ai-engineer-local",
    trigger: "step_halted",
    status: "failed",
    phase_id: "p1",
    skill_version: "abc1234",
    halted_reason: "Lesson L1-1 exceeded max_cycles",
    metrics: { total_tokens: 12000, total_duration_ms: 45000 },
    flags: [{
      severity: "bug",
      origin: "cli_run_log",
      code: "MAX_CYCLES_REACHED",
      fingerprint: "cli_run_log:MAX_CYCLES_REACHED:lesson",
      lesson_id: "L1-1",
      summary: "Lesson L1-1 hit 3 cycles",
      evidence: { cycles: 3 },
    }],
    ...overrides,
  };
}

Deno.test("app_report_course_telemetry records report + flags, propagates phase_id, and is idempotent", async () => {
  const { db, reports, flags } = createTelemetryDb();
  const callActorA = registerTool(db, actorA);
  const callActorB = registerTool(db, actorB);

  const first = await callActorA(sampleReport({
    flags: [
      {
        severity: "bug",
        origin: "cli_run_log",
        code: "MAX_CYCLES_REACHED",
        fingerprint: "fp-inherit",
        lesson_id: "L1-1",
        summary: "Inherits report phase",
        evidence: {},
      },
      {
        severity: "suspect",
        origin: "review_gate",
        code: "STUCK_LESSON",
        fingerprint: "fp-override",
        phase_id: "p2",
        lesson_id: "L2-1",
        summary: "Overrides report phase",
        evidence: {},
      },
    ],
  }));
  assert.deepEqual(first, {
    state: "recorded",
    report_id: "20000000-0000-4000-8000-000000000001",
    flags_recorded: 2,
  });
  assert.equal(reports.length, 1);
  assert.equal(flags.length, 2);
  assert.equal(flags[0].phase_id, "p1");
  assert.equal(flags[1].phase_id, "p2");
  assert.equal(flags[0].report_id, "20000000-0000-4000-8000-000000000001");
  assert.equal(flags[0].source_id, sourceId);
  assert.equal(flags[0].course_slug, "ai-engineer-local");

  const retry = await callActorA(sampleReport());
  assert.deepEqual(retry, {
    state: "already_recorded",
    report_id: "20000000-0000-4000-8000-000000000001",
    flags_recorded: 0,
  });
  assert.equal(reports.length, 1);

  await assert.rejects(() => callActorB(sampleReport()), /TELEMETRY_REPORT_ID_CONFLICT/);
});

Deno.test("app_report_course_telemetry handles concurrent 23505 unique violation race safely", async () => {
  const { db: sameActorDb } = createTelemetryDb({ simulateRaceForActor: actorA });
  const callSame = registerTool(sameActorDb, actorA);
  const res = await callSame(sampleReport());
  assert.deepEqual(res, {
    state: "already_recorded",
    report_id: "20000000-0000-4000-8000-000000000001",
    flags_recorded: 0,
  });

  const { db: diffActorDb } = createTelemetryDb({ simulateRaceForActor: actorB });
  const callDiff = registerTool(diffActorDb, actorA);
  await assert.rejects(() => callDiff(sampleReport()), /TELEMETRY_REPORT_ID_CONFLICT/);
});

Deno.test("app_report_course_telemetry permits null slug/source for mcp_error and rejects null slug on other triggers", async () => {
  const { db, reports, flags } = createTelemetryDb();
  const call = registerTool(db, actorA);

  const ok = await call(sampleReport({
    trigger: "mcp_error",
    source_id: null,
    course_slug: null,
    flags: [{
      severity: "bug",
      origin: "mcp_validator",
      code: "MCP_CONTRACT_ERROR",
      fingerprint: "mcp_validator:app_prepare_course_import:IMPORT_UPLOAD_UNAVAILABLE",
      summary: "Prepare upload failed",
      evidence: { tool: "app_prepare_course_import" },
    }],
  }));
  assert.equal(ok.state, "recorded");
  assert.equal(reports[0].course_slug, null);
  assert.equal(flags[0].course_slug, null);

  for (const trigger of ["step_halted", "phase_done", "push_ok", "push_blocked", "manual_sync"]) {
    await assert.rejects(
      () => call(sampleReport({
        report_id: crypto.randomUUID(),
        trigger,
        course_slug: null,
      })),
      /TELEMETRY_COURSE_SLUG_REQUIRED/,
    );
  }
});

Deno.test("app_report_course_telemetry enforces all size, schema, and secret guards", async () => {
  const { db } = createTelemetryDb();
  const call = registerTool(db, actorA);

  await assert.rejects(
    () => call(sampleReport({ metrics: { blob: "m".repeat(MAX_METRICS_BYTES + 10) } })),
    /TELEMETRY_METRICS_TOO_LARGE/,
  );

  const tooManyFlags = Array.from({ length: MAX_FLAGS + 1 }, (_, idx) => ({
    severity: "suspect",
    origin: "cli_run_log",
    code: "HIGH_RETRY_LESSON",
    fingerprint: `fp-${idx}`,
    summary: `Flag ${idx}`,
    evidence: {},
  }));
  await assert.rejects(() => call(sampleReport({ flags: tooManyFlags })), /TELEMETRY_PAYLOAD_INVALID/);

  await assert.rejects(
    () => call(sampleReport({
      flags: [{
        severity: "suspect",
        origin: "cli_run_log",
        code: "HIGH_RETRY_LESSON",
        fingerprint: "fp-big",
        summary: "Big evidence",
        evidence: { blob: "a".repeat(MAX_EVIDENCE_BYTES + 10) },
      }],
    })),
    /TELEMETRY_EVIDENCE_TOO_LARGE/,
  );

  await assert.rejects(
    () => call(sampleReport({ halted_reason: "x".repeat(MAX_TELEMETRY_BYTES) })),
    /TELEMETRY_PAYLOAD_TOO_LARGE/,
  );

  await assert.rejects(
    () => call(sampleReport({
      flags: [{
        severity: "bug",
        origin: "cli_run_log",
        code: "lowercase_code",
        fingerprint: "fp",
        summary: "bad code",
        evidence: {},
      }],
    })),
    /TELEMETRY_PAYLOAD_INVALID/,
  );

  await assert.rejects(
    () => call(sampleReport({
      flags: [{
        severity: "bug",
        origin: "cli_run_log",
        code: "STEP_ERROR",
        fingerprint: "fp",
        summary: "   ",
        evidence: {},
      }],
    })),
    /TELEMETRY_PAYLOAD_INVALID/,
  );

  const fakeJwt = `eyJ${"a".repeat(24)}.eyJ${"b".repeat(24)}.${"c".repeat(24)}`;
  await assert.rejects(
    () => call(sampleReport({ halted_reason: `Failed with ${fakeJwt}` })),
    /TELEMETRY_SECRET_DETECTED/,
  );

  await assert.rejects(
    () => call(sampleReport({
      flags: [{
        severity: "bug",
        origin: "cli_run_log",
        code: "STEP_ERROR",
        fingerprint: "fp",
        summary: "Has nested bearer",
        evidence: { auth: "Bearer super_secret_token_value_12345" },
      }],
    })),
    /TELEMETRY_SECRET_DETECTED/,
  );

  await assert.rejects(
    () => call(sampleReport({ metrics: { note: "service_role key: leaked_value_here" } })),
    /TELEMETRY_SECRET_DETECTED/,
  );
});

Deno.test("recordMcpErrorTelemetry scrubs secrets/paths and extracts error codes", async () => {
  const { db, reports, flags } = createTelemetryDb();
  const fakeJwt = `eyJ${"a".repeat(24)}.eyJ${"b".repeat(24)}.${"c".repeat(24)}`;
  const err = new Error(
    `INVALID_LESSON: C:\\Users\\Alice\\repo and /home/bob/work failed Bearer secret_value_1234567890 ${fakeJwt}`,
  );

  await recordMcpErrorTelemetry(
    db as unknown as Parameters<typeof recordMcpErrorTelemetry>[0],
    actorA,
    "app_preview_course_import",
    err,
    { source_id: sourceId, course_slug: "demo-course" },
  );

  assert.equal(reports.length, 1);
  assert.equal(flags.length, 1);
  const halted = String(reports[0].halted_reason);
  assert.ok(!halted.includes("Alice"));
  assert.ok(!halted.includes("bob"));
  assert.ok(!halted.includes(fakeJwt));
  assert.ok(!halted.includes("secret_value_1234567890"));
  assert.ok(halted.includes("<home>"));
  assert.ok(halted.includes("[REDACTED_JWT]"));
  assert.equal((flags[0].evidence as Record<string, unknown>).error_code, "INVALID_LESSON");
  assert.equal(extractMcpErrorCode(new Error("plain lowercase failure")), "MCP_TOOL_ERROR");
  assert.equal(extractMcpErrorCode(new Error("RELEASE_LOCALES_INCOMPLETE: vi")), "RELEASE_LOCALES_INCOMPLETE");
});

Deno.test("passive telemetry helpers fail open when report or flags insert fails", async () => {
  for (const opts of [{ failReportInsert: true }, { failFlagsInsert: true }]) {
    const { db } = createTelemetryDb(opts);

    await recordMcpErrorTelemetry(
      db as unknown as Parameters<typeof recordMcpErrorTelemetry>[0],
      actorA,
      "app_preview_course_import",
      new Error("INVALID_LESSON: L1-1"),
      { source_id: sourceId, course_slug: "demo-course" },
    );

    await recordMcpSuccessFlags(
      db as unknown as Parameters<typeof recordMcpSuccessFlags>[0],
      actorA,
      {
        toolName: "app_commit_course_import",
        source_id: sourceId,
        course_slug: "demo-course",
        flags: [{
          severity: "suspect",
          origin: "mcp_validator",
          code: "STUCK_LESSON",
          fingerprint: "mcp_validator:STUCK_LESSON",
          lesson_id: "L1-1",
          summary: "Stuck lesson",
          evidence: {},
        }],
      },
    );
  }
  // Verify direct call to recordTelemetryReport rejects cleanly when flags insert fails.
  const { db: strictDb } = createTelemetryDb({ failFlagsInsert: true });
  await assert.rejects(() => recordTelemetryReport(
    strictDb as unknown as Parameters<typeof recordTelemetryReport>[0],
    actorA,
    sampleReport(),
  ), /flags insert failed/);
});
