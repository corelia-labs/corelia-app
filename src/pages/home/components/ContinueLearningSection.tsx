import { MonitorPlay } from "@phosphor-icons/react";
import type { TFunction } from "i18next";
import { Chip } from "@/components/ui/chip";
import { EmptyStateIllustration } from "@/components/ui/empty-state-illustration";
import { PublicCourseCard } from "@/components/courses/PublicCourseCard";
import type { FocusCard } from "../utils/homeTypes";
import { useRevealOnScroll } from "@/hooks/useRevealOnScroll";
import { HomeCourseCardSkeletonRow } from "./HomeCourseCardSkeleton";

export function ContinueLearningSection({
  t,
  focusCards,
  enrolledCourseCount,
  loading = false,
}: {
  t: TFunction<"common">;
  focusCards: FocusCard[];
  enrolledCourseCount: number;
  loading?: boolean;
}) {
  const revealRef = useRevealOnScroll<HTMLElement>();

  return (
    <section ref={revealRef} className="motion-reveal mobile-bleed-surface px-5 sm:px-0">
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <MonitorPlay
          aria-hidden="true"
          className="size-5 shrink-0 text-foreground-muted"
          weight="duotone"
        />
        <h2 className="text-body-large font-body font-medium text-foreground">
          {t("home.sections.enrolledCourses")}
        </h2>
        {enrolledCourseCount > 0 ? (
          <Chip size="xsmall" shape="circle">
            {enrolledCourseCount}
          </Chip>
        ) : null}
      </div>

      {loading ? (
        <HomeCourseCardSkeletonRow showProgress />
      ) : focusCards.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-start gap-6">
          {focusCards.map((item) => (
            <div
              key={item.id}
              className="min-w-[240px] max-w-none sm:max-w-[335px] flex-[1_1_100%] sm:flex-[1_1_240px] @min-[504px]:@max-[807px]:flex-[1_1_240px]!"
            >
              <PublicCourseCard
                course={item.course}
                href={item.action}
                lessonCount={item.lessonCount}
                remainingDurationSeconds={item.remainingDurationSeconds}
                showRemainingTime
                showProgress
                progress={{ enrolled: true, percent: item.progress, completed: item.completed }}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex h-[200px] w-full items-center justify-center p-6">
          <EmptyStateIllustration
            type="empty"
            size="tiny"
            description={t("home.sections.startFromCatalogTitle")}
          />
        </div>
      )}
    </section>
  );
}
