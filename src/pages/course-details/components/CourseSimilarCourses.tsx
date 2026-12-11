import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { coursesCatalogQueryOptions } from "@/features/courses/courseQueries";
import type { Course } from "@/types/courses";
import { pickSimilarCourses } from "../utils/similarCourses";
import { CourseCourseGrid } from "./CourseCourseGrid";

export function CourseSimilarCourses({ course }: { course: Course }) {
  const { t, i18n } = useTranslation("courses");
  const catalogOptions = coursesCatalogQueryOptions(i18n.language);
  const { data } = useQuery({
    ...catalogOptions,
    // The detail page should not show the global loader for a secondary tab.
    meta: { scope: "public", showInGlobalLoading: false },
  });
  const similar = useMemo(
    () => pickSimilarCourses(course, data ?? []),
    [course, data],
  );

  if (similar.length === 0) {
    return (
      <p className="text-sm text-foreground-muted">
        {String(t("detail.courseDetail.similarEmpty"))}
      </p>
    );
  }
  return <CourseCourseGrid courses={similar} />;
}
