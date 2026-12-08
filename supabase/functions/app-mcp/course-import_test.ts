import assert from "node:assert/strict";
import { decodeCourseBundle, registerCourseImport, sha256 } from "./course-import.ts";

const source = "10000000-0000-4000-8000-000000000001";
const actor = "10000000-0000-4000-8000-000000000002";
const importId = "10000000-0000-4000-8000-000000000003";
const preview = { state: "preview", preview_token: "a".repeat(32) };
const imported = { state: "imported" };
const png = btoa(String.fromCharCode(137, 80, 78, 71, 13, 10, 26, 10, ...new Uint8Array(16)));

async function fixture() {
  const bundle = {
    version: 1, source_id: source, slug: "import-draft", primary_locale: "en", map: { kind: "skill", slug: "import-test" },
    course: {
      title: "Course", description: "", short_description: "", level: "beginner",
      learning_outcomes: [], is_updating: true,
    },
    phases: [{
      id: "p1", digest: "b".repeat(64), sections: [{ id: "s1", sort_order: 0, data: {} }],
      lessons: [{
        id: "L2", section_id: "s1", sort_order: 0, published: true,
        data: { title: "Lesson", description_markdown: `![Old](/lesson-image/${source}/old.png)` },
      }],
      questions: [],
    }],
    stuck_lessons: [], course_locales: [{ locale: "vi", data: { title: "Khóa học" } }], section_locales: [],
    lesson_locales: [{
      locale: "vi", lesson_id: "L2",
      data: { description_markdown: `![New](/lesson-image/${source}/new.png)` },
    }],
    assets: [
      { file: "cover.png", cover: true, base64: png },
      { file: "old.png", cover: false, base64: png },
      { file: "new.png", cover: false, base64: png },
    ],
  };
  const bytes = new TextEncoder().encode(JSON.stringify(bundle));
  const digest = await sha256(bytes);
  const { assets } = await decodeCourseBundle(bytes.buffer, digest, "https://storage.example");
  const [cover, oldImage, newImage] = assets.map(({ bucket, path }) => `${bucket}/${path}`);

  const objects = new Set<string>();
  const calls = { list: [] as string[], upload: [] as string[], info: [] as string[], commit: 0, remove: 0 };
  const faults = { commit: false, lookup: false, failed: "", duplicate: "", duplicateWithoutObject: false };
  const session = { digest, bytes: bytes.length, created_at: new Date().toISOString(), result: null as null | typeof imported };
  const lookup = {
    select() { return lookup; },
    eq() { return lookup; },
    maybeSingle() { return { data: session }; },
  };
  const db = {
    from: () => lookup,
    rpc: (_name: string, args: { p_expected: string | null }) => {
      if (!args.p_expected) return { data: preview };
      calls.commit++;
      if (faults.commit) return { error: { message: "IMPORT_PREVIEW_STALE" } };
      session.result = imported;
      return { data: imported };
    },
    storage: {
      from: (bucket: string) => ({
        download() { return { data: new Blob([bytes]) }; },
        remove() {
          calls.remove++;
          return { error: null };
        },
        list(folder: string, options: { offset: number; limit: number }) {
          const prefix = `${bucket}/${folder}/`;
          calls.list.push(`${bucket}/${folder}:${options.offset}`);
          if (faults.lookup) return { data: null, error: { message: "storage unavailable" } };
          const names = [...objects].filter((path) => path.startsWith(prefix))
            .map((path) => path.slice(prefix.length)).filter((name) => !name.includes("/")).sort();
          return { data: names.slice(options.offset, options.offset + options.limit).map((name) => ({ id: name, name })) };
        },
        upload(path: string, _bytes: Uint8Array, options: { upsert: boolean }) {
          assert.equal(options.upsert, false);
          const key = `${bucket}/${path}`;
          calls.upload.push(key);
          if (faults.failed === key) return { error: { message: "storage unavailable" } };
          if (faults.duplicate === key) {
            if (!faults.duplicateWithoutObject) objects.add(key);
            return { error: { message: "The resource already exists" } };
          }
          assert(!objects.has(key), "tried to upload an asset that was already delivered");
          objects.add(key);
          return { error: null };
        },
        info(path: string) {
          const key = `${bucket}/${path}`;
          calls.info.push(key);
          return { data: objects.has(key) ? { id: key } : null };
        },
      }),
    },
  };
  type Args = { import_id: string; preview_token?: string };
  type Tool = (args: Args) => Promise<{ content: { text: string }[] }>;
  const tools = new Map<string, Tool>();
  const server = { registerTool: (name: string, _config: unknown, tool: Tool) => tools.set(name, tool) };
  registerCourseImport(
    server as unknown as Parameters<typeof registerCourseImport>[0],
    db as unknown as Parameters<typeof registerCourseImport>[1],
    actor,
  );
  const previewTool = tools.get("app_preview_course_import")!;
  const commitTool = tools.get("app_commit_course_import")!;
  return {
    cover, oldImage, newImage, objects, calls, faults,
    preview: () => previewTool({ import_id: importId }),
    commit: async (token = preview.preview_token) => JSON.parse((await commitTool({ import_id: importId, preview_token: token })).content[0].text),
  };
}

Deno.test("preview skips asset checks and commit only uploads missing assets across list pages", async () => {
  const { cover, oldImage, newImage, objects, calls, preview, commit } = await fixture();
  objects.add(cover);
  objects.add(oldImage);
  for (let index = 0; index < 100; index++) {
    objects.add(`app/course-thumbnails/${source}/lessons/a-${index}.png`);
  }
  await preview();
  assert.deepEqual(calls.list, []);
  assert.deepEqual(calls.upload, []);
  assert.deepEqual(await commit(), imported);
  assert.deepEqual(calls.upload, [newImage]);
  assert.deepEqual(calls.list, [
    `cdn/course-thumbnails/${source}:0`, `app/course-thumbnails/${source}/lessons:0`,
    `app/course-thumbnails/${source}/lessons:100`,
  ]);
  assert.deepEqual(await commit(), imported);
  assert.equal(calls.upload.length, 1);
  assert.equal(calls.list.length, 3);
  assert.equal(calls.commit, 1);
  assert.equal(calls.remove, 1);
});

Deno.test("a fully delivered bundle commits without asset uploads", async () => {
  const { cover, oldImage, newImage, objects, calls, commit } = await fixture();
  for (const asset of [cover, oldImage, newImage]) objects.add(asset);
  assert.deepEqual(await commit(), imported);
  assert.deepEqual(calls.upload, []);
  assert.equal(calls.commit, 1);
});

Deno.test("lookup failure blocks uploads and a partial upload retries only remaining files", async () => {
  const { cover, oldImage, newImage, objects, calls, faults, commit } = await fixture();
  faults.lookup = true;
  await assert.rejects(commit, /IMPORT_ASSET_LOOKUP_FAILED/);
  assert.deepEqual(calls.upload, []);

  faults.lookup = false;
  faults.failed = oldImage;
  await assert.rejects(commit, /IMPORT_ASSET_UPLOAD_FAILED/);
  assert.equal(calls.commit, 0);
  assert.equal(calls.remove, 0);
  assert.deepEqual([...objects], [cover, newImage]);

  faults.failed = "";
  calls.upload.length = 0;
  assert.deepEqual(await commit(), imported);
  assert.deepEqual(calls.upload, [oldImage]);
  assert.equal(calls.commit, 1);
  assert.equal(calls.remove, 1);
});

Deno.test("a concurrent duplicate succeeds only when the exact object is present", async () => {
  const { cover, oldImage, newImage, objects, calls, faults, commit } = await fixture();
  objects.add(cover);
  objects.add(oldImage);
  faults.duplicate = newImage;
  faults.duplicateWithoutObject = true;
  await assert.rejects(commit, /IMPORT_ASSET_UPLOAD_FAILED/);
  assert.equal(calls.commit, 0);
  assert.deepEqual(calls.info, [newImage]);

  faults.duplicateWithoutObject = false;
  assert.deepEqual(await commit(), imported);
  assert.deepEqual(calls.info, [newImage, newImage]);
  assert.equal(calls.commit, 1);
});

Deno.test("a stale preview token fails before asset discovery", async () => {
  const { calls, commit } = await fixture();
  await assert.rejects(commit("0".repeat(32)), /IMPORT_PREVIEW_STALE/);
  assert.deepEqual(calls.list, []);
  assert.deepEqual(calls.upload, []);
  assert.equal(calls.commit, 0);
  assert.equal(calls.remove, 0);
});

Deno.test("retry after a rejected DB commit reuses uploaded assets and retains the staged bundle", async () => {
  const { calls, commit, faults } = await fixture();
  faults.commit = true;
  await assert.rejects(commit(), /IMPORT_PREVIEW_STALE/);
  assert.equal(calls.upload.length, 3);
  assert.equal(calls.remove, 0);

  faults.commit = false;
  calls.upload.length = 0;
  assert.deepEqual(await commit(), imported);
  assert.deepEqual(calls.upload, []);
  assert.equal(calls.commit, 2);
  assert.equal(calls.remove, 1);
});

Deno.test("passive telemetry records MCP errors, stuck lessons on commit, and editor_changes on release only", async () => {
  const bundle = {
    version: 1, source_id: source, slug: "telemetry-hook-course", primary_locale: "en", map: { kind: "skill", slug: "import-test" },
    course: {
      title: "Course", description: "", short_description: "", level: "beginner",
      learning_outcomes: [], is_updating: false, final_assignment_title: "Capstone",
    },
    phases: [{
      id: "p1", digest: "b".repeat(64), sections: [{ id: "s1", sort_order: 0, data: {} }],
      lessons: [{
        id: "L2", section_id: "s1", sort_order: 0, published: false,
        data: { title: "Lesson", description_markdown: "Content" },
      }],
      questions: [],
    }],
    stuck_lessons: ["L2"], course_locales: [], section_locales: [], lesson_locales: [],
    assets: [{ file: "cover.png", cover: true, base64: png }],
  };
  const bytes = new TextEncoder().encode(JSON.stringify(bundle));
  const digest = await sha256(bytes);
  const { assets } = await decodeCourseBundle(bytes.buffer, digest, "https://storage.example");
  const coverKey = `${assets[0].bucket}/${assets[0].path}`;
  const objects = new Set<string>([coverKey]);
  const telemetryReports: Record<string, unknown>[] = [];
  const telemetryFlags: Record<string, unknown>[] = [];
  const session = { digest, bytes: bytes.length, created_at: new Date().toISOString(), result: null as unknown };

  const db = {
    from(table: string) {
      if (table === "app_course_authoring_reports") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }) }) }),
          insert: (row: Record<string, unknown>) => {
            telemetryReports.push(row);
            return { error: null };
          },
        };
      }
      if (table === "app_course_authoring_flags") {
        return {
          insert: (rows: Record<string, unknown>[]) => {
            telemetryFlags.push(...rows);
            return { error: null };
          },
        };
      }
      const lookup = {
        select: () => lookup,
        eq: () => lookup,
        maybeSingle: () => ({ data: session }),
      };
      return lookup;
    },
    rpc(name: string, args: { p_expected: string | null }) {
      if (name === "app_course_import") {
        if (!args.p_expected) return { data: preview };
        const committed = { state: "imported", course_id: source, slug: bundle.slug, stuck_lessons: ["L2"] };
        session.result = committed;
        return { data: committed };
      }
      if (name === "app_course_release") {
        if (!args.p_expected) {
          return {
            data: {
              state: "preview", course_id: source, slug: bundle.slug, published: false,
              preview_token: "c".repeat(32), editor_changes: ["lesson:L2"], baseline_missing: false,
            },
          };
        }
        return {
          data: {
            state: "released", course_id: source, slug: bundle.slug, published: true,
            editor_changes: ["lesson:L2"],
          },
        };
      }
      throw new Error(`Unexpected rpc: ${name}`);
    },
    storage: {
      from: (bucket: string) => ({
        download: () => ({ data: new Blob([bytes]) }),
        remove: () => ({ error: null }),
        list: (folder: string) => {
          const prefix = `${bucket}/${folder}/`;
          const names = [...objects].filter((p) => p.startsWith(prefix)).map((p) => p.slice(prefix.length));
          return { data: names.map((name) => ({ id: name, name })) };
        },
        upload: () => ({ error: null }),
        info: () => ({ data: null }),
      }),
    },
  };

  type Tool = (args: Record<string, unknown>) => Promise<{ content: { text: string }[] }>;
  const tools = new Map<string, Tool>();
  const server = { registerTool: (name: string, _config: unknown, fn: Tool) => tools.set(name, fn) };
  registerCourseImport(
    server as unknown as Parameters<typeof registerCourseImport>[0],
    db as unknown as Parameters<typeof registerCourseImport>[1],
    actor,
  );

  await assert.rejects(
    () => tools.get("app_commit_course_import")!({ import_id: importId, preview_token: "0".repeat(32) }),
    /IMPORT_PREVIEW_STALE/,
  );
  assert.equal(telemetryReports.length, 1);
  assert.equal(telemetryReports[0].trigger, "mcp_error");
  assert.equal(telemetryReports[0].source_id, source);
  assert.equal(telemetryReports[0].course_slug, bundle.slug);
  assert.equal(telemetryFlags[0].code, "MCP_CONTRACT_ERROR");

  await tools.get("app_commit_course_import")!({ import_id: importId, preview_token: preview.preview_token });
  assert.equal(telemetryReports.length, 2);
  assert.equal(telemetryFlags.filter((f) => f.code === "STUCK_LESSON").length, 1);

  await tools.get("app_preview_course_release")!({ course_id: source, target_locales: [] });
  assert.equal(telemetryFlags.filter((f) => f.code === "EDITOR_MANUAL_FIX").length, 0);

  await tools.get("app_release_course")!({ course_id: source, target_locales: [], preview_token: "c".repeat(32) });
  assert.equal(telemetryFlags.filter((f) => f.code === "EDITOR_MANUAL_FIX").length, 1);
});

Deno.test("passive telemetry covers all 5 import/release tools and skips retries, clean commits, and catalog reads", async () => {
  const bundle = {
    version: 1, source_id: source, slug: "clean-telemetry-course", primary_locale: "en", map: { kind: "skill", slug: "import-test" },
    course: {
      title: "Course", description: "", short_description: "", level: "beginner",
      learning_outcomes: [], is_updating: false, final_assignment_title: "Capstone",
    },
    phases: [{
      id: "p1", digest: "b".repeat(64), sections: [{ id: "s1", sort_order: 0, data: {} }],
      lessons: [{
        id: "L2", section_id: "s1", sort_order: 0, published: true,
        data: { title: "Lesson", description_markdown: "Content" },
      }],
      questions: [],
    }],
    stuck_lessons: [], course_locales: [], section_locales: [], lesson_locales: [],
    assets: [{ file: "cover.png", cover: true, base64: png }],
  };
  const bytes = new TextEncoder().encode(JSON.stringify(bundle));
  const digest = await sha256(bytes);
  const { assets } = await decodeCourseBundle(bytes.buffer, digest, "https://storage.example");
  const coverKey = `${assets[0].bucket}/${assets[0].path}`;
  const objects = new Set<string>([coverKey]);
  const telemetryReports: Record<string, unknown>[] = [];
  const telemetryFlags: Record<string, unknown>[] = [];
  const faults = { prepareUploadFail: false, previewBadHash: false, releasePreviewFail: false, releaseFail: false, releaseState: "released" as string, editorChanges: [] as string[] };
  const session = { digest, bytes: bytes.length, created_at: new Date().toISOString(), result: null as unknown };

  const db = {
    from(table: string) {
      if (table === "app_course_authoring_reports") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }) }) }),
          insert: (row: Record<string, unknown>) => {
            telemetryReports.push(row);
            return { error: null };
          },
        };
      }
      if (table === "app_course_authoring_flags") {
        return {
          insert: (rows: Record<string, unknown>[]) => {
            telemetryFlags.push(...rows);
            return { error: null };
          },
        };
      }
      if (table === "courses") {
        const q = {
          select: () => q,
          eq: () => q,
          is: () => q,
          order: () => q,
          limit: () => ({ data: [], error: null }),
        };
        return q;
      }
      const lookup = {
        select: () => lookup,
        eq: () => lookup,
        is: () => lookup,
        lt: () => lookup,
        limit: () => ({ data: [], error: null }),
        insert: () => ({ error: null }),
        maybeSingle: () => ({
          data: faults.previewBadHash ? { ...session, digest: "0".repeat(64) } : session,
        }),
        single: () => ({ data: session }),
      };
      return lookup;
    },
    rpc(name: string, args: { p_expected: string | null }) {
      if (name === "app_course_import") {
        if (!args.p_expected) return { data: preview };
        const committed = { state: "imported", course_id: source, slug: bundle.slug, stuck_lessons: [] };
        session.result = committed;
        return { data: committed };
      }
      if (name === "app_course_release") {
        if (!args.p_expected) {
          if (faults.releasePreviewFail) return { error: { message: "RELEASE_LOCALES_INCOMPLETE", details: "vi" } };
          return {
            data: {
              state: "preview", course_id: source, slug: bundle.slug, published: false,
              preview_token: "c".repeat(32), editor_changes: faults.editorChanges, baseline_missing: false,
            },
          };
        }
        if (faults.releaseFail) return { error: { message: "RELEASE_PREVIEW_STALE" } };
        return {
          data: {
            state: faults.releaseState, course_id: source, slug: bundle.slug, published: true,
            editor_changes: faults.editorChanges,
          },
        };
      }
      throw new Error(`Unexpected rpc: ${name}`);
    },
    storage: {
      from: (bucket: string) => ({
        createSignedUploadUrl: () =>
          faults.prepareUploadFail
            ? { data: null, error: { message: "storage down" } }
            : { data: { signedUrl: "https://storage.example/upload" }, error: null },
        download: () => ({ data: new Blob([bytes]) }),
        remove: () => ({ error: null }),
        list: (folder: string) => {
          const prefix = `${bucket}/${folder}/`;
          const names = [...objects].filter((p) => p.startsWith(prefix)).map((p) => p.slice(prefix.length));
          return { data: names.map((name) => ({ id: name, name })) };
        },
        upload: () => ({ error: null }),
        info: () => ({ data: null }),
      }),
    },
  };

  type Tool = (args: Record<string, unknown>) => Promise<{ content: { text: string }[] }>;
  const tools = new Map<string, Tool>();
  const server = { registerTool: (name: string, _config: unknown, fn: Tool) => tools.set(name, fn) };
  registerCourseImport(
    server as unknown as Parameters<typeof registerCourseImport>[0],
    db as unknown as Parameters<typeof registerCourseImport>[1],
    actor,
  );

  // 1. Out-of-scope app_list_course_catalog emits 0 telemetry.
  await tools.get("app_list_course_catalog")!({ limit: 10 });
  assert.equal(telemetryReports.length, 0);

  // 2. app_prepare_course_import failures (with and without update_draft_id).
  faults.prepareUploadFail = true;
  await assert.rejects(
    () => tools.get("app_prepare_course_import")!({ sha256: "a".repeat(64), bytes: 100 }),
    /IMPORT_UPLOAD_UNAVAILABLE/,
  );
  assert.equal(telemetryReports.at(-1)?.source_id, null);
  assert.equal(telemetryReports.at(-1)?.course_slug, null);

  await assert.rejects(
    () => tools.get("app_prepare_course_import")!({ sha256: "a".repeat(64), bytes: 100, update_draft_id: source }),
    /IMPORT_UPLOAD_UNAVAILABLE/,
  );
  assert.equal(telemetryReports.at(-1)?.source_id, source);
  faults.prepareUploadFail = false;

  // 3. app_preview_course_import failure.
  faults.previewBadHash = true;
  await assert.rejects(
    () => tools.get("app_preview_course_import")!({ import_id: importId }),
    /IMPORT_BUNDLE_HASH_MISMATCH/,
  );
  assert.equal(telemetryReports.at(-1)?.import_id, importId);
  faults.previewBadHash = false;

  // 4. Clean commit + retry emits 0 additional reports.
  const countBeforeCleanCommit = telemetryReports.length;
  await tools.get("app_commit_course_import")!({ import_id: importId, preview_token: preview.preview_token });
  await tools.get("app_commit_course_import")!({ import_id: importId, preview_token: preview.preview_token });
  assert.equal(telemetryReports.length, countBeforeCleanCommit);

  // 5. app_preview_course_release failure.
  faults.releasePreviewFail = true;
  await assert.rejects(
    () => tools.get("app_preview_course_release")!({ course_id: source, target_locales: ["vi"] }),
    /RELEASE_LOCALES_INCOMPLETE/,
  );
  assert.equal(telemetryReports.at(-1)?.source_id, source);
  faults.releasePreviewFail = false;

  // 6. app_release_course failure, clean release, and already_released replay.
  faults.releaseFail = true;
  await assert.rejects(
    () => tools.get("app_release_course")!({ course_id: source, target_locales: [], preview_token: "c".repeat(32) }),
    /RELEASE_PREVIEW_STALE/,
  );
  assert.equal(telemetryReports.at(-1)?.source_id, source);
  faults.releaseFail = false;

  const countBeforeCleanRelease = telemetryReports.length;
  await tools.get("app_release_course")!({ course_id: source, target_locales: [], preview_token: "c".repeat(32) });
  assert.equal(telemetryReports.length, countBeforeCleanRelease);

  faults.releaseState = "already_released";
  faults.editorChanges = ["lesson:L2"];
  await tools.get("app_release_course")!({ course_id: source, target_locales: [], preview_token: "c".repeat(32) });
  assert.equal(telemetryReports.length, countBeforeCleanRelease);
});

async function encodeBundle(extra: Record<string, unknown>) {
  const bundle = {
    version: 1, source_id: source, slug: "map-course", primary_locale: "en", map: { kind: "skill", slug: "react" },
    course: { title: "Course", description: "", short_description: "", level: "beginner", learning_outcomes: [], is_updating: false },
    phases: [{
      id: "p1", digest: "b".repeat(64), sections: [{ id: "s1", sort_order: 0, data: {} }],
      lessons: [{ id: "L1", section_id: "s1", sort_order: 0, published: true, data: { title: "Lesson", description_markdown: "Text" } }],
      questions: [],
    }],
    stuck_lessons: [], course_locales: [], section_locales: [], lesson_locales: [], assets: [],
    ...extra,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(bundle));
  return { bytes, digest: await sha256(bytes) };
}

Deno.test("bundle map is required, validated, and passed to the import RPC outside course data", async () => {
  const withMap = await encodeBundle({});
  const decoded = await decodeCourseBundle(withMap.bytes.buffer, withMap.digest, "https://storage.example");
  assert.deepEqual(decoded.payload.map, { kind: "skill", slug: "react" });
  assert.equal("map" in decoded.payload.course, false);

  for (const map of [
    undefined,
    { kind: "track", slug: "react" },
    { kind: "skill", slug: "React" },
    { kind: "skill", slug: "react--native" },
    { kind: "skill" },
    "react",
  ]) {
    const bad = await encodeBundle({ map });
    await assert.rejects(
      () => decodeCourseBundle(bad.bytes.buffer, bad.digest, "https://storage.example"),
      /INVALID_COURSE_BUNDLE: map/,
    );
  }
});

Deno.test("catalog returns the course map columns", async () => {
  let selected = "";
  const row = { id: source, slug: "react-native-basics", map: "react-native", map_kind: "skill", modules: [] };
  const query = {
    select: (columns: string) => { selected = columns; return query; },
    eq: () => query, is: () => query, order: () => query, gt: () => query,
    limit: () => Promise.resolve({ data: [row], error: null }),
  };
  type Tool = (args: Record<string, unknown>) => Promise<{ content: { text: string }[] }>;
  const tools = new Map<string, Tool>();
  const server = { registerTool: (name: string, _config: unknown, fn: Tool) => tools.set(name, fn) };
  registerCourseImport(
    server as unknown as Parameters<typeof registerCourseImport>[0],
    { from: () => query, storage: { from: () => ({}) } } as unknown as Parameters<typeof registerCourseImport>[1],
    actor,
  );
  const output = JSON.parse((await tools.get("app_list_course_catalog")!({ limit: 10 })).content[0].text);
  assert.match(selected, /(^|,)map:map_slug,map_kind,/);
  assert.equal(output.courses[0].map, "react-native");
  assert.equal(output.courses[0].map_kind, "skill");
});
