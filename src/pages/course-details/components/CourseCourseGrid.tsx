import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { PublicCourseCard } from "@/components/courses/PublicCourseCard";
import { Skeleton } from "@/components/ui/skeleton";
import { createMockParticipantPreview } from "@/components/participants/participantPreview";
import { coursesCatalogLessonCountsQueryOptions } from "@/features/courses/courseQueries";
import type { Course } from "@/types/courses";

/** Placeholder with the same geometry as the grid below. */
export function CourseCourseGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2" aria-busy="true">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex flex-col">
          <Skeleton className="aspect-video w-full rounded-md" />
          <div className="flex flex-col gap-4 p-4">
            <Skeleton className="h-[22px] w-3/4" />
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-6 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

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
