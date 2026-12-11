import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { PublicCourseCard } from "@/components/courses/PublicCourseCard";
import { createMockParticipantPreview } from "@/components/participants/participantPreview";
import { coursesCatalogLessonCountsQueryOptions } from "@/features/courses/courseQueries";
import type { Course } from "@/types/courses";

/** Two-column grid of course cards used by the instructor and similar-courses tabs. */
export function CourseCourseGrid({ courses }: { courses: Course[] }) {
  const courseIds = useMemo(() => courses.map((course) => course.id), [courses]);
  const { data: lessonCounts } = useQuery(
    coursesCatalogLessonCountsQueryOptions(courseIds),
  );
  // Temporary display data, same as the other course lists, until real counts exist.
  const participantPreviewByCourse = useMemo(
    () =>
      new Map(
        courses.map((course) => [course.id, createMockParticipantPreview(course.id)]),
      ),
    [courses],
  );

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      {courses.map((course) => (
        <PublicCourseCard
          key={course.id}
          course={course}
          variant="catalog"
          lessonCount={lessonCounts?.get(course.id)}
          participantPreview={participantPreviewByCourse.get(course.id)!}
        />
      ))}
    </div>
  );
}
