import type { McpServer } from "npm:@modelcontextprotocol/server@^2.0.0";
import { z } from "npm:zod@^4.3.6";
import type { SupabaseClient } from "../corelia-api/lib/supabase.ts";

export const MAX_TELEMETRY_BYTES = 64 * 1024;
export const MAX_FLAGS = 50;
export const MAX_METRICS_BYTES = 8192;
export const MAX_EVIDENCE_BYTES = 1024;

const JWT_PATTERN = /eyJ[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}/;
const SERVICE_KEY_PATTERN = /service_role\s*key\s*[:=]\s*[^\s]+/i;
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._-]{20,}/i;
const encoder = new TextEncoder();

export function utf8Bytes(value: unknown): number {
  return encoder.encode(typeof value === "string" ? value : JSON.stringify(value)).length;
}

export function containsSensitiveSecret(text: string): boolean {
  return JWT_PATTERN.test(text) || SERVICE_KEY_PATTERN.test(text) || BEARER_PATTERN.test(text);
}

export function sanitizeTelemetryString(text: string, maxLen: number): string {
  const scrubbed = text
    .replace(/eyJ[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}/g, "[REDACTED_JWT]")
    .replace(/service_role\s*key\s*[:=]\s*[^\s]+/gi, "service_role_key=[REDACTED]")
    .replace(/\bBearer\s+[A-Za-z0-9._-]{20,}/gi, "Bearer [REDACTED]")
    .replace(/[A-Za-z]:\\Users\\[^\\\s"']+/g, "<home>")
    .replace(/\/(?:Users|home)\/[^/\s"']+/g, "<home>")
    .trim();
  if (scrubbed.length <= maxLen) return scrubbed;
  return `${scrubbed.slice(0, Math.max(0, maxLen - 3))}...`;
}

export const flagSchema = z.object({
  severity: z.enum(["bug", "suspect", "warning"]),
  origin: z.enum(["mcp_validator", "cli_run_log", "cli_quality_gate", "review_gate"]),
  code: z.string().regex(/^[A-Z][A-Z0-9_]{1,63}$/),
  fingerprint: z.string().trim().min(1).max(200),
  phase_id: z.string().max(120).nullable().optional(),
  lesson_id: z.string().max(120).nullable().optional(),
  summary: z.string().trim().min(1).max(300),
  evidence: z.record(z.string(), z.unknown()).default({}),
});

export type TelemetryFlagInput = z.infer<typeof flagSchema>;

export const telemetryInputSchema = z.object({
  report_id: z.string().uuid(),
  source_id: z.string().uuid().nullable().optional(),
  course_slug: z.string().trim().min(1).max(160).nullable().optional(),
  import_id: z.string().uuid().nullable().optional(),
  trigger: z.enum(["step_halted", "phase_done", "push_blocked", "push_ok", "mcp_error", "manual_sync"]),
  status: z.enum(["ok", "needs_attention", "failed"]),
  phase_id: z.string().max(120).nullable().optional(),
  skill_version: z.string().trim().min(1).max(80).default("unknown"),
  halted_reason: z.string().max(500).nullable().optional(),
  metrics: z.record(z.string(), z.unknown()).default({}),
  flags: z.array(flagSchema).max(MAX_FLAGS).default([]),
});

export type TelemetryReportInput = z.infer<typeof telemetryInputSchema>;

function resultJson(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
}

export function extractMcpErrorCode(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "MCP_TOOL_ERROR");
  const match = message.match(/\b([A-Z][A-Z0-9_]{2,63})\b/);
  return match ? match[1] : "MCP_TOOL_ERROR";
}

function fitEvidence(raw: Record<string, unknown>): Record<string, unknown> {
  if (utf8Bytes(raw) <= MAX_EVIDENCE_BYTES) return raw;
  return {
    tool: typeof raw.tool === "string" ? raw.tool : undefined,
    error_code: typeof raw.error_code === "string" ? raw.error_code : undefined,
    truncated: true,
  };
}

export async function recordTelemetryReport(
  db: SupabaseClient,
  actor: string,
  rawInput: unknown,
): Promise<{ state: "recorded" | "already_recorded"; report_id: string; flags_recorded: number }> {
  const serializedInput = JSON.stringify(rawInput ?? {});
  if (utf8Bytes(serializedInput) > MAX_TELEMETRY_BYTES) {
    throw new Error("TELEMETRY_PAYLOAD_TOO_LARGE");
  }
  const parsed = telemetryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(`TELEMETRY_PAYLOAD_INVALID: ${parsed.error.issues[0]?.path.join(".") || "root"}`);
  }
  const data = parsed.data;
  if (data.trigger !== "mcp_error" && !data.course_slug) {
    throw new Error("TELEMETRY_COURSE_SLUG_REQUIRED");
  }
  if (utf8Bytes(data.metrics) > MAX_METRICS_BYTES) {
    throw new Error("TELEMETRY_METRICS_TOO_LARGE");
  }
  for (let i = 0; i < data.flags.length; i++) {
    if (utf8Bytes(data.flags[i].evidence) > MAX_EVIDENCE_BYTES) {
      throw new Error(`TELEMETRY_EVIDENCE_TOO_LARGE: flags.${i}`);
    }
  }
  if (containsSensitiveSecret(JSON.stringify(data))) {
    throw new Error("TELEMETRY_SECRET_DETECTED");
  }

  const existing = await db
    .from("app_course_authoring_reports")
    .select("id,actor")
    .eq("id", data.report_id)
    .maybeSingle();
  if (existing.error) throw new Error(existing.error.message);
  if (existing.data) {
    if (existing.data.actor !== actor) {
      throw new Error("TELEMETRY_REPORT_ID_CONFLICT");
    }
    return { state: "already_recorded", report_id: data.report_id, flags_recorded: 0 };
  }

  const reportInsert = await db.from("app_course_authoring_reports").insert({
    id: data.report_id,
    source_id: data.source_id ?? null,
    course_slug: data.course_slug ?? null,
    actor,
    import_id: data.import_id ?? null,
    trigger: data.trigger,
    status: data.status,
    phase_id: data.phase_id ?? null,
    skill_version: data.skill_version,
    halted_reason: data.halted_reason ?? null,
    metrics: data.metrics,
  });

  if (reportInsert.error) {
    if (reportInsert.error.code === "23505") {
      const retryCheck = await db
        .from("app_course_authoring_reports")
        .select("id,actor")
        .eq("id", data.report_id)
        .maybeSingle();
      if (retryCheck.data?.actor === actor) {
        return { state: "already_recorded", report_id: data.report_id, flags_recorded: 0 };
      }
      throw new Error("TELEMETRY_REPORT_ID_CONFLICT");
    }
    throw new Error(reportInsert.error.message);
  }

  if (data.flags.length > 0) {
    const flagRows = data.flags.map((flag) => ({
      report_id: data.report_id,
      source_id: data.source_id ?? null,
      course_slug: data.course_slug ?? null,
      phase_id: flag.phase_id ?? data.phase_id ?? null,
      lesson_id: flag.lesson_id ?? null,
      severity: flag.severity,
      origin: flag.origin,
      code: flag.code,
      fingerprint: flag.fingerprint,
      summary: flag.summary,
      evidence: flag.evidence,
    }));
    const flagsInsert = await db.from("app_course_authoring_flags").insert(flagRows);
    if (flagsInsert.error) {
      throw new Error(flagsInsert.error.message);
    }
  }

  return { state: "recorded", report_id: data.report_id, flags_recorded: data.flags.length };
}

export async function recordMcpErrorTelemetry(
  db: SupabaseClient,
  actor: string,
  toolName: string,
  error: unknown,
  context: { source_id?: string | null; course_slug?: string | null; import_id?: string | null } = {},
): Promise<void> {
  try {
    const rawMsg = error instanceof Error ? error.message : String(error ?? "Unknown App MCP error");
    const errorCode = extractMcpErrorCode(error);
    const cleanMsg = sanitizeTelemetryString(rawMsg, 500) || errorCode;
    const summary = sanitizeTelemetryString(`${toolName} failed: ${cleanMsg}`, 300) || `${toolName} failed`;

    await recordTelemetryReport(db, actor, {
      report_id: crypto.randomUUID(),
      source_id: context.source_id ?? null,
      course_slug: context.course_slug ?? null,
      import_id: context.import_id ?? null,
      trigger: "mcp_error",
      status: "failed",
      skill_version: "server",
      halted_reason: cleanMsg,
      metrics: { tool: toolName, error_code: errorCode },
      flags: [{
        severity: "bug",
        origin: "mcp_validator",
        code: "MCP_CONTRACT_ERROR",
        fingerprint: sanitizeTelemetryString(`mcp_validator:${toolName}:${errorCode}`, 200),
        summary,
        evidence: fitEvidence({ tool: toolName, error_code: errorCode }),
      }],
    });
  } catch (telemetryErr) {
    console.warn("Passive MCP error telemetry failed", telemetryErr);
  }
}

export async function recordMcpSuccessFlags(
  db: SupabaseClient,
  actor: string,
  opts: {
    toolName: string;
    source_id?: string | null;
    course_slug?: string | null;
    import_id?: string | null;
    flags: TelemetryFlagInput[];
  },
): Promise<void> {
  if (!opts.flags.length) return;
  try {
    await recordTelemetryReport(db, actor, {
      report_id: crypto.randomUUID(),
      source_id: opts.source_id ?? null,
      course_slug: opts.course_slug ?? null,
      import_id: opts.import_id ?? null,
      trigger: "push_ok",
      status: "needs_attention",
      skill_version: "server",
      metrics: { tool: opts.toolName, flag_count: opts.flags.length },
      flags: opts.flags.slice(0, MAX_FLAGS),
    });
  } catch (telemetryErr) {
    console.warn("Passive MCP success telemetry failed", telemetryErr);
  }
}

export function registerCourseTelemetry(server: McpServer, db: SupabaseClient, actor: string) {
  server.registerTool("app_report_course_telemetry", {
    title: "Report course authoring telemetry",
    description: "Record compressed local course-authoring metrics and bug/suspect flags idempotently by report_id.",
    inputSchema: telemetryInputSchema,
    annotations: { idempotentHint: true },
  }, async (args) => {
    const out = await recordTelemetryReport(db, actor, args);
    return resultJson(out);
  });
}
