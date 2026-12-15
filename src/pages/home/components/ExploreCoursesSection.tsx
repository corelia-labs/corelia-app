import { useMemo } from "react";
import { FileText } from "@phosphor-icons/react";
import type { TFunction } from "i18next";
import { NavLink } from "react-router";
import { Button } from "@/components/ui/button";
import { PublicCourseCard } from "@/components/courses/PublicCourseCard";
import type { Course } from "@/types/courses";
import { useRevealOnScroll } from "@/hooks/useRevealOnScroll";
import { HomeCourseCardSkeletonRow } from "./HomeCourseCardSkeleton";

export function ExploreCoursesSection({
  t,
  courseCatalog,
  courseLessonCounts,
  loading = false,
  error = false,
  onRetry,
}: {
  t: TFunction<"common">;
  courseCatalog: Course[];
  courseLessonCounts: Record<string, number | null>;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  const revealRef = useRevealOnScroll<HTMLElement>();
  const recommendedCourses: Course[] = useMemo(() => {
    const seenCourseIds = new Set<string>();

    return (courseCatalog ?? [])
      .filter((course) => {
        if (seenCourseIds.has(course.id)) return false;
        seenCourseIds.add(course.id);
        return true;
      })
      .slice(0, 2);
  }, [courseCatalog]);

  return (
    <section ref={revealRef} className="motion-reveal mobile-bleed-surface px-5 sm:px-0">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <h2 className="text-body-large font-body font-medium text-foreground">
          {t("home.sections.recommendedTitle")}
        </h2>
        <Button
          render={<NavLink to="/courses" />}
          nativeButton={false}
          variant="cta" hierarchy="tertiary"
          size="small"
          className="capitalize"
        >
          {t("home.sections.seeAll")}
        </Button>
      </div>
      {loading ? (
        <HomeCourseCardSkeletonRow />
      ) : error && (courseCatalog ?? []).length === 0 ? (
        <div className="flex w-full flex-col items-center gap-3 py-12 text-center sm:py-16" role="alert">
          <p className="text-sm text-foreground-muted">{t("home.sections.loadFailed")}</p>
          {onRetry ? (
            <Button type="button" size="small" variant="cta" hierarchy="secondary" onClick={onRetry}>
              {t("actions.retry")}
            </Button>
          ) : null}
        </div>
      ) : (
      <div className="mt-3 flex flex-wrap gap-6">
        {(courseCatalog ?? []).length === 0 ? (
          <div className="flex w-full flex-col items-center gap-3 py-12 text-center sm:py-16">
            <div className="flex size-12 items-center justify-center rounded-full bg-surface-raised">
              <FileText className="size-6 text-foreground-subtle" aria-hidden weight="duotone" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{t("home.sections.exploreTitle")}</p>
              <p className="mt-0.5 text-xs text-foreground-muted">
                {t("home.sections.startFromCatalogSubtitle")}
              </p>
            </div>
            <Button size="small" render={<NavLink to="/courses" />} nativeButton={false}>
              {t("home.exploreCourses")}
            </Button>
          </div>
        ) : (
          recommendedCourses.map((course) => (
            <div
              key={course.id}
              className="min-w-[240px] max-w-none sm:max-w-[335px] flex-[1_1_100%] sm:flex-[1_1_240px] @min-[504px]:@max-[807px]:flex-[1_1_240px]!"
            >
              <PublicCourseCard
                course={course}
                lessonCount={courseLessonCounts[course.id] ?? undefined}
                showLevel
                showDuration
              />
            </div>
          ))
        )}
      </div>
      )}
    </section>
  );
}
