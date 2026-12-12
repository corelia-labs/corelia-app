import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateLearningProgress } from "@/features/learning/invalidateLearningProgress";
import { Info } from "lucide-react";
import { FileText, PlayIcon, TimerIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CourseBadge } from "@/components/courses/CourseBadge";
import { AiCourseBadge } from "@/components/courses/AiCourseBadge";
import { Badge } from "@/components/ui/badge";
import { Timestamp } from "@/components/ui/timestamp";
import i18n from "@/i18n";
import {
  checkAndIssueCertificate,
  courseHasCertificate,
  getCoursePrimaryLocale,
  normalizeCourseLocale,
  pickCourseContentLocale,
} from "@/lib/courses";
import {
  formatDuration,
  getCourseLevelLabel,
  getYoutubeVideoId,
  type Course,
  type CourseLesson,
  type Enrollment,
} from "@/types/courses";
import type { ContentLocale } from "@/lib/locales";
import { Link } from "react-router";

interface CourseHeroProps {
  course: Course;
  enrollment: Enrollment | null;
  isPaidUpfront: boolean;
  isFreeWithPaidCertificate: boolean;
  previewLessons: CourseLesson[];
  displayTotalDuration: number;
  curriculumCountLabel: string;
  /** YouTube URL of the first video lesson, used as the preview image in the large media block. */
  introVideoUrl?: string | null;
  /** Study path of that lesson; clicking the preview opens it. */
  introLessonPath?: string | null;
  onCertificateClaimed?: (issuedAt: string) => void;
}

export function CourseHero({
  course,
  enrollment,
  isPaidUpfront,
  isFreeWithPaidCertificate,
  previewLessons,
  displayTotalDuration,
  curriculumCountLabel,
  introVideoUrl,
  introLessonPath,
  onCertificateClaimed,
}: CourseHeroProps) {
  const { t } = useTranslation(["courses", "common"]);
  const translate = (key: string, options?: Record<string, unknown>) =>
    String(t(key as never, options as never));
  const translateCommon = (key: string, options?: Record<string, unknown>) =>
    String(t(`common:${key}` as never, options as never));
  const [claiming, setClaiming] = useState(false);
  const claimInFlight = useRef(false);
  const queryClient = useQueryClient();
  const hasCourseCertificate = courseHasCertificate(course);
  const isCertificateIssued = !!enrollment?.certificate_issued_at;
  const canClaimCertificate =
    !course.is_updating && !isCertificateIssued && hasCourseCertificate && Boolean(enrollment?.completed_at);
  const showCertificateAvailableBadge =
    !course.is_updating && hasCourseCertificate && !isCertificateIssued && !canClaimCertificate;

  const handleClaimCertificate = async () => {
    if (!enrollment || !canClaimCertificate || claimInFlight.current) return;
    claimInFlight.current = true;
    setClaiming(true);
    try {
      const result = await checkAndIssueCertificate(enrollment.user_id, course.id);
      if (result.issued) {
        onCertificateClaimed?.(result.certificate_issued_at || new Date().toISOString());
        await invalidateLearningProgress(queryClient, enrollment.user_id, course.id);
      } else if (result.message) {
        toast.error(result.message);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : translate("detail.courseDetail.claimCertificateFailed"));
    } finally {
      claimInFlight.current = false;
      setClaiming(false);
    }
  };

  const contentLocale = pickCourseContentLocale(course, i18n.language);
  // Keep this in sync with sidebar language panel; hero only needs fallback notice.
  const primaryContentLocale = getCoursePrimaryLocale(course);
  void normalizeCourseLocale(
    course.i18n?.default_video_primary_locale ?? primaryContentLocale,
  );
  const uiLocale = normalizeCourseLocale(i18n.language);
  const shouldShowContentLocaleNotice = uiLocale !== contentLocale;

  const localeLabel = (loc: ContentLocale) => translateCommon(`language.${loc}`);

  const introVideoId = introVideoUrl ? getYoutubeVideoId(introVideoUrl) : null;

  return (
    <section className="flex flex-col gap-8">
        <div className="flex min-w-0 flex-col gap-4">
          <h1 data-course-title className="font-display text-display-small text-foreground">
            {course.title}
          </h1>

          {course.short_description ? (
            <p className="max-w-[640px] font-body text-body-large text-foreground-subtle">
              {course.short_description}
            </p>
          ) : null}

          <Timestamp
            type="full"
            size="large"
            className="gap-3"
            date={(
              <span className="inline-flex items-center gap-3">
                <Badge size="small" color="primary">
                  {getCourseLevelLabel(course.level)}
                </Badge>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <FileText className="size-6" aria-hidden weight="duotone" />
                  {curriculumCountLabel}
                </span>
              </span>
            )}
            time={displayTotalDuration > 0 ? (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <TimerIcon className="size-6" aria-hidden weight="duotone" />
                {formatDuration(displayTotalDuration)}
              </span>
            ) : undefined}
          />

          <div className="flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
            <CourseBadge variant="secondary">{translate("pricing.freeLearning")}</CourseBadge>
            <AiCourseBadge course={course} />
            {showCertificateAvailableBadge ? (
              <CourseBadge variant="secondary">
                {translate("detail.courseDetail.certificateAvailable")}
              </CourseBadge>
            ) : null}
            {isPaidUpfront && previewLessons.length > 0 ? (
              <CourseBadge variant="success">
                {translate("detail.courseDetail.lessonCountPreview", {
                  count: previewLessons.length,
                })}
              </CourseBadge>
            ) : null}
            {isFreeWithPaidCertificate ? (
              <CourseBadge variant="secondary">
                {translate("filters.pricing.certificate")}
              </CourseBadge>
            ) : null}
            {course.is_external_aggregated ? (
              <CourseBadge variant="outline">External Source</CourseBadge>
            ) : null}
            {isCertificateIssued ? (
              <CourseBadge variant="success">
                {translate("detail.courseDetail.certificateIssued")}
              </CourseBadge>
            ) : canClaimCertificate ? (
              <button
                type="button"
                onClick={() => void handleClaimCertificate()}
                disabled={claiming}
                className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary hover:bg-primary/20 disabled:opacity-50"
              >
                {claiming ? "…" : translate("detail.courseDetail.claimCertificate")}
              </button>
            ) : null}
          </div>

          <div className="grid gap-4 text-sm empty:hidden">
            {course.is_updating ? (
              <div className="rounded-md border border-border-subtle bg-surface-raised p-4 text-sm">
                <div className="flex items-start gap-2">
                  <Info
                    className="mt-0.5 size-4 shrink-0 text-foreground-muted"
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">
                  {translate(
                    "detail.courseDetail.courseUpdatingNotice.title",
                  )}
                    </p>
                    <p className="mt-1 text-foreground-muted">
                      {translate(
                        "detail.courseDetail.courseUpdatingNotice.body",
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            {shouldShowContentLocaleNotice ? (
              <div className="rounded-md border border-border-subtle bg-surface-raised p-4 text-sm">
                <div className="flex items-start gap-2">
                  <Info
                    className="mt-0.5 size-4 shrink-0 text-foreground-muted"
                    aria-hidden
                  />
                  <p className="min-w-0 text-foreground-muted">
                    {translate(
                      "courses:detail.courseDetail.language.contentFallbackNotice",
                      {
                        content: localeLabel(contentLocale),
                      },
                    )}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {introVideoId && introLessonPath ? (
          <Link
            to={introLessonPath}
            aria-label={translate("detail.courseDetail.previewCourse")}
            className="mobile-bleed-surface group relative block aspect-video w-full overflow-hidden bg-surface-raised"
          >
            <img
              src={`https://i.ytimg.com/vi/${introVideoId}/hqdefault.jpg`}
              alt=""
              loading="eager"
              decoding="async"
              className="absolute inset-0 size-full object-cover"
            />
            <span
              aria-hidden
              className="absolute inset-0 bg-linear-to-b from-transparent to-background/90"
            />
            <span
              aria-hidden
              className="absolute left-1/2 top-1/2 grid h-12 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-xl bg-red-600/90 text-white transition-transform duration-150 group-hover:scale-105"
            >
              <PlayIcon className="size-7" weight="fill" />
            </span>
            <span className="absolute inset-x-0 bottom-0 px-4 pb-3 pt-1.5 text-center font-display text-sm font-semibold capitalize leading-5 tracking-[0.14px] text-white">
              {translate("detail.courseDetail.previewCourse")}
            </span>
          </Link>
        ) : null}
    </section>
  );
}
