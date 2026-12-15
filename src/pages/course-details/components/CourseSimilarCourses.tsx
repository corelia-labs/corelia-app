import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { QueryErrorState } from "@/components/QueryErrorState";
import { coursesCatalogQueryOptions } from "@/features/courses/courseQueries";
import type { Course } from "@/types/courses";
import { pickSimilarCourses } from "../utils/similarCourses";
import { CourseCourseGrid, CourseCourseGridSkeleton } from "./CourseCourseGrid";

export function CourseSimilarCourses({ course }: { course: Course }) {
  const { t, i18n } = useTranslation("courses");
  const catalogOptions = coursesCatalogQueryOptions(i18n.language);
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    ...catalogOptions,
    // The detail page should not show the global loader for a secondary tab.
    meta: { scope: "public", showInGlobalLoading: false },
  });
  const similar = useMemo(
    () => pickSimilarCourses(course, data ?? []),
    [course, data],
  );

  if (isPending) return <CourseCourseGridSkeleton />;

  if (isError && !data) {
    return <QueryErrorState message={String(t("learning.loadError"))} retrying={isFetching} onRetry={() => void refetch()} />;
  }

  if (similar.length === 0) {
    return (
      <p className="text-sm text-foreground-muted">
        {String(t("detail.courseDetail.similarEmpty"))}
      </p>
    );
  }
  return <CourseCourseGrid courses={similar} />;
}
