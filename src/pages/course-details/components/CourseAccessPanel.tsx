import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { ListChecks } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { optimizedImageSrcSet, optimizedImageUrl } from "@/lib/imageUrl";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionHeader } from "@/components/SectionHeader";
import { skeletonRevealClass } from "@/components/loading/skeletonReveal";
import { cn } from "@/lib/utils";
import type { CourseLesson } from "@/types/courses";

interface CourseAccessPanelProps {
  resolvedCourseId: string | null;
  enrolled: boolean;
  isPublicEmptyCurriculum: boolean;
  hasStarted: boolean;
  nextLesson: CourseLesson | null;
  enrolling: boolean;
  /** Enrollment status still resolving: hold the CTA so "Enroll" never flashes for enrolled users. */
  loading?: boolean;
  onContinue: () => void;
  onEnroll: () => void;
  /** Course cover shown at the top of the card (Figma: sidebar "About this course"). */
  thumbnailUrl?: string | null;
  courseTitle?: string;
  className?: string;
}

export function CourseAccessPanel({
  resolvedCourseId,
  enrolled,
  isPublicEmptyCurriculum,
  hasStarted,
  nextLesson,
  enrolling,
  loading = false,
  onContinue,
  onEnroll,
  thumbnailUrl,
  courseTitle,
  className,
}: CourseAccessPanelProps) {
  const { t } = useTranslation("courses");
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const translate = (key: string, options?: Record<string, unknown>) =>
    String(t(key as never, options as never));

  return (
    <section
      aria-labelledby="course-about-title"
      className={cn("flex flex-col gap-2.5 rounded-2xl border border-border px-4 pb-4 pt-3", className)}
    >
      <SectionHeader
        className="gap-2"
        titleId="course-about-title"
        icon={<ListChecks className="size-5 shrink-0 text-foreground-muted" weight="duotone" aria-hidden />}
        title={translate("detail.accessPanel.aboutCourse")}
      />
      <div className="flex flex-col gap-2.5">
        {thumbnailUrl && thumbnailUrl !== failedThumbnail ? (
          <img
            src={optimizedImageUrl(thumbnailUrl, { width: 600 })}
            srcSet={optimizedImageSrcSet(thumbnailUrl, 600)}
            alt={courseTitle ?? ""}
            loading="lazy"
            decoding="async"
            onError={() => setFailedThumbnail(thumbnailUrl)}
            className="aspect-video w-full rounded-md object-cover"
          />
        ) : (
          <div aria-hidden className="aspect-video w-full rounded-md bg-surface-raised" />
        )}
        {loading && !isPublicEmptyCurriculum ? (
          <div className={skeletonRevealClass()} role="status" aria-busy="true" aria-label={translate("detail.loadingCourse")}>
            <Skeleton className="mb-4 h-4 w-full" />
            <Skeleton className="mb-4 h-14 w-full rounded-md" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ) : isPublicEmptyCurriculum ? (
          <p className="text-sm leading-relaxed text-foreground-muted">{translate("detail.accessPanel.contentComingSoon")}</p>
        ) : enrolled ? (
          <>
            {/* <p className="mb-3 text-sm leading-relaxed text-foreground-muted">{translate("detail.accessPanel.enterToLearn")}</p>
            <div className="mb-4 rounded-md bg-surface-raised p-3">
              <div className="flex items-center justify-between gap-3 text-xs text-foreground-muted">
                <span>{translate("detail.accessPanel.currentProgress")}</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-base">
                <div className="h-full rounded-full bg-success" style={{ width: `${progressPercent}%` }} />
              </div>
            </div> */}
            <Button size="small" className="motion-press w-full" onClick={onContinue} disabled={!resolvedCourseId}>
              {nextLesson
                ? hasStarted
                  ? translate("detail.spotlight.continueLearning")
                  : translate("catalog.card.startLearning")
                : translate("detail.spotlight.enterLearningPage")}
              <ArrowRight className="size-4" />
            </Button>
          </>
        ) : (
          <>
            <Button size="small" className="motion-press w-full capitalize" disabled={enrolling} onClick={onEnroll}>
              {enrolling ? translate("detail.accessPanel.processing") : translate("detail.accessPanel.enrollAndEnter")}
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
