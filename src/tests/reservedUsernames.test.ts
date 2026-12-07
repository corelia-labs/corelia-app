import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const path = (rel: string) => fileURLToPath(new URL(`../../${rel}`, import.meta.url));
const slice = (text: string, from: string, to: string) => {
  const start = text.indexOf(from);
  return text.slice(start, text.indexOf(to, start));
};
const migrationDir = path("supabase/migrations/");
const migrationFile = readdirSync(migrationDir).find((f) => f.endsWith("_profile_username_rules.sql"))!;
const dbNames = new Set(
  [...slice(readFileSync(migrationDir + migrationFile, "utf8"), "INSERT INTO private.reserved_usernames", ";")
    .matchAll(/\('([a-z0-9-]+)'\)/g)].map((m) => m[1]),
);
const quoted = (text: string) => [...text.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);

describe("reserved usernames stay in sync", () => {
  it("database list equals the worker's PAGE_NAMES", () => {
    const worker = slice(readFileSync(path("worker/og.ts"), "utf8"), "const PAGE_NAMES = new Set([", "]);");
    expect(new Set(quoted(worker))).toEqual(dbNames);
  });

  it("UserHandleRedirect blocks exactly the names reserved in the database", () => {
    const redirect = slice(
      readFileSync(path("src/pages/users/UserHandleRedirect.tsx"), "utf8"),
      "const RESERVED_HANDLES = new Set([",
      "]);",
    );
    expect(new Set(quoted(redirect))).toEqual(dbNames);
  });

  it("database file-extension rule equals the worker's FILE_LIKE", () => {
    const sql = readFileSync(migrationDir + migrationFile, "utf8");
    const worker = readFileSync(path("worker/og.ts"), "utf8");
    const dbExtensions = sql.match(/~\* '\\\.\(\?:([^)]*)\)\$'/)?.[1];
    const workerExtensions = worker.match(/FILE_LIKE = \/\\\.\(\?:([^)]*)\)\$\/i/)?.[1];
    expect(dbExtensions).toBeTruthy();
    expect(dbExtensions).toBe(workerExtensions);
  });
});
