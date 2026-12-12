import type { Course } from "@/types/courses";

function normalizeSkill(value: string) {
  return value.trim().toLowerCase();
}

/**
 * Ranks other published courses by how close they are to `current`:
 * shared skills weigh most, then same level, then same instructor.
 * Ties fall back to the most recently updated course.
 */
export function pickSimilarCourses(
  current: Course,
  candidates: Course[],
  limit = 4,
): Course[] {
  const currentSkills = new Set(
    (current.skills ?? []).map(normalizeSkill).filter(Boolean),
  );

  return candidates
    .filter((candidate) => candidate.id !== current.id)
    .map((candidate) => {
      const sharedSkills = new Set(
        (candidate.skills ?? [])
          .map(normalizeSkill)
          .filter((skill) => currentSkills.has(skill)),
      ).size;
      const score =
        sharedSkills * 2 +
        (candidate.level === current.level ? 1 : 0) +
        (candidate.instructor_id === current.instructor_id ? 1 : 0);
      return { candidate, score };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (Date.parse(b.candidate.updated_at) || 0) -
          (Date.parse(a.candidate.updated_at) || 0),
    )
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}
