import { expect, it } from "vitest";
import type { Course } from "@/types/courses";
import { pickSimilarCourses } from "./similarCourses";

const course = (id: string, over: Partial<Course> = {}) =>
  ({
    id,
    level: "beginner",
    instructor_id: "i1",
    skills: [],
    updated_at: "2026-01-01T00:00:00Z",
    ...over,
  }) as Course;

it("excludes the current course and ranks shared skills above level", () => {
  const current = course("c", { skills: ["Solidity", "Foundry"], level: "beginner" });
  const picked = pickSimilarCourses(current, [
    current,
    course("same-level", { instructor_id: "i2" }),
    course("shared-skills", { instructor_id: "i2", level: "advanced", skills: ["solidity"] }),
  ]);
  expect(picked.map((c) => c.id)).toEqual(["shared-skills", "same-level"]);
});

it("breaks ties by most recent update and respects the limit", () => {
  const current = course("c", { instructor_id: "x", level: "advanced" });
  const picked = pickSimilarCourses(
    current,
    [
      course("old", { updated_at: "2025-01-01T00:00:00Z" }),
      course("new", { updated_at: "2026-06-01T00:00:00Z" }),
      course("mid", { updated_at: "2026-03-01T00:00:00Z" }),
    ],
    2,
  );
  expect(picked.map((c) => c.id)).toEqual(["new", "mid"]);
});

it("ranks a shared skill above level and instructor together", () => {
  const current = course("c", { skills: ["Solidity"] });
  const picked = pickSimilarCourses(current, [
    course("metadata-only", { updated_at: "2026-06-01T00:00:00Z" }),
    course("shared-skill", { skills: ["solidity"], level: "advanced", instructor_id: "i2" }),
  ]);
  expect(picked.map((c) => c.id)).toEqual(["shared-skill", "metadata-only"]);
});

it("ranks the same level above the same instructor", () => {
  const picked = pickSimilarCourses(course("c"), [
    course("same-instructor", { level: "advanced", updated_at: "2026-06-01T00:00:00Z" }),
    course("same-level", { instructor_id: "i2" }),
  ]);
  expect(picked.map((c) => c.id)).toEqual(["same-level", "same-instructor"]);
});
