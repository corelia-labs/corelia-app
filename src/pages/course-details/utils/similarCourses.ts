import type { Course } from "@/types/courses";

function normalizeSkill(value: string) {
  return value.trim().toLowerCase();
}

/**
 * Ranks other published courses by how close they are to `current`:
 * more shared skills first, then same level, then same instructor.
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
      return {
        candidate,
        sharedSkills,
        sameLevel: Number(candidate.level === current.level),
        sameInstructor: Number(candidate.instructor_id === current.instructor_id),
      };
    })
    .sort(
      (a, b) =>
        b.sharedSkills - a.sharedSkills ||
        b.sameLevel - a.sameLevel ||
        b.sameInstructor - a.sameInstructor ||
        (Date.parse(b.candidate.updated_at) || 0) -
          (Date.parse(a.candidate.updated_at) || 0),
    )
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}
