import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { QueryErrorState } from "@/components/QueryErrorState";
import { SectionHeader } from "@/components/SectionHeader";
import { instructorCoursesQueryOptions } from "@/features/courses/courseQueries";
import { CourseCourseGrid } from "./CourseCourseGrid";

export function CourseInstructorCourses({
  instructorId,
  excludeCourseId,
}: {
  instructorId: string | undefined;
  excludeCourseId: string;
}) {
  const { t, i18n } = useTranslation("courses");
  const { data, isError, isFetching, refetch } = useQuery(instructorCoursesQueryOptions(instructorId, i18n.language));
  const courses = useMemo(
    () => (data ?? []).filter((course) => course.id !== excludeCourseId),
    [data, excludeCourseId],
  );
  if (isError && !data) {
    return <QueryErrorState message={String(t("learning.loadError"))} retrying={isFetching} onRetry={() => void refetch()} />;
  }
  if (courses.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <SectionHeader title={String(t("detail.courseDetail.otherCoursesByInstructor"))} />
      <CourseCourseGrid courses={courses} />
    </section>
  );
}
