import { useState } from "react";
import { optimizedImageSrcSet, optimizedImageUrl } from "@/lib/imageUrl";
import { Link } from "react-router";
import { BookOpen, FileText, TimerIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { AiCourseCover } from "@/components/courses/AiCourseCover";
import { Badge } from "@/components/ui/badge";
import { ParticipantSummary } from "@/components/participants/ParticipantSummary";
import { Timestamp } from "@/components/ui/timestamp";
import { ProgressBar } from "@/components/ui/progress";
import {
  formatCompactParticipantCount,
  type ParticipantPreviewData,
} from "@/components/participants/participantPreview";
import { formatDuration, getCourseLevelLabel, type Course } from "@/types/courses";

type CourseCardData = Pick<Course, "id" | "title" | "level" | "thumbnail_url" | "total_duration_seconds"> &
  Partial<Pick<Course, "slug" | "course_type" | "short_description">>;

type PublicCourseCardProps = {
  course: CourseCardData;
  /** Link đích. Mặc định là trang khóa học. */
  href?: string;
  /** Số bài. Chỉ hiện khi được truyền vào. */
  lessonCount?: number;
  /** Thời gian còn lại (giây). Chỉ hiện khi showRemainingTime = true. */
  remainingDurationSeconds?: number | null;
  /** Mặc định false. Bật để hiện thời gian còn lại thay cho thời lượng tổng. */
  showRemainingTime?: boolean;
  /** Mặc định false. Hiện cấp độ. */
  showLevel?: boolean;
  /** Mặc định false. Hiện thời lượng tổng. */
  showDuration?: boolean;
  /** Mặc định false. Hiện mô tả ngắn. */
  showDescription?: boolean;
  /** Mặc định false. Hiện người học. */
  showParticipants?: boolean;
  participantPreview?: ParticipantPreviewData;
  /** Mặc định false. Hiện thanh tiến độ khi người dùng đã ghi danh. */
  showProgress?: boolean;
  progress?: { enrolled: boolean; percent: number; completed: boolean };
};

export function PublicCourseCard({
  course,
  href,
  lessonCount,
  remainingDurationSeconds,
  showRemainingTime = false,
  showLevel = false,
  showDuration = false,
  showDescription = false,
  showParticipants = false,
  participantPreview,
  showProgress = false,
  progress,
}: PublicCourseCardProps) {
  const { t: tCommon } = useTranslation("common");
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const percent = Math.max(0, Math.min(100, progress?.percent ?? 0));

  const formatRemaining = (seconds: number) => {
    const totalMinutes = Math.ceil(seconds / 60);
    return tCommon("home.meta.remainingDuration", {
      hours: Math.floor(totalMinutes / 60),
      minutes: totalMinutes % 60,
    });
  };

  const hasDateInfo = showLevel || lessonCount !== undefined;
  const dateSlot = hasDateInfo ? (
    <span className="flex items-center gap-2">
      {showLevel ? <Badge size="small" color="primary">{getCourseLevelLabel(course.level)}</Badge> : null}
      {lessonCount !== undefined ? (
        <span className="flex items-center gap-1 whitespace-nowrap">
          <FileText className="size-4" aria-hidden weight="duotone" />
          {tCommon("home.meta.lessonCount", { count: lessonCount })}
        </span>
      ) : null}
    </span>
  ) : null;

  const timeSlot =
    showRemainingTime && typeof remainingDurationSeconds === "number" ? (
      <span className="flex items-center gap-1 whitespace-nowrap">
        <TimerIcon className="size-4" aria-hidden weight="duotone" />
        {formatRemaining(remainingDurationSeconds)}
      </span>
    ) : showDuration ? (
      <span className="flex items-center gap-1 whitespace-nowrap">
        <TimerIcon className="size-4" aria-hidden weight="duotone" />
        {formatDuration(Number(course.total_duration_seconds) || 0)}
      </span>
    ) : null;

  return (
    <Link
      to={href ?? `/courses/${course.slug || course.id}`}
      className="motion-hover-card flex min-w-0 flex-col overflow-hidden rounded-xl focus-visible:outline-primary"
    >
      <div className="relative aspect-video overflow-hidden rounded-xl border border-border bg-surface-raised">
        {course.course_type === "ai_generated"
          ? <AiCourseCover seed={course.id} className="absolute inset-0 size-full" />
          : <div className="absolute inset-0 flex items-center justify-center"><BookOpen className="size-10 text-foreground-muted" aria-hidden weight="duotone" /></div>}
        {course.thumbnail_url && failedImage !== course.thumbnail_url ? <img src={optimizedImageUrl(course.thumbnail_url, { width: 400 })} srcSet={optimizedImageSrcSet(course.thumbnail_url, 400)} decoding="async" alt="" loading="lazy" onError={() => setFailedImage(course.thumbnail_url ?? null)} className="relative size-full object-cover" /> : null}
      </div>
      <div className="flex flex-1 flex-col px-md py-xl">
        <div className="space-y-2">
          <h3 className="line-clamp-1 text-heading-medium font-display">{course.title}</h3>
          {showDescription && course.short_description ? (
            <p className="line-clamp-3 text-sm leading-6 text-foreground-muted">{course.short_description}</p>
          ) : null}
          {dateSlot || timeSlot ? (
            <Timestamp type="full" className="flex min-h-5" date={dateSlot} time={timeSlot} />
          ) : null}
        </div>
        {showParticipants && participantPreview ? (
          <ParticipantSummary
            className="mt-4"
            count={participantPreview.count}
            participants={participantPreview.participants}
            summary={tCommon("home.meta.learners", {
              displayCount: formatCompactParticipantCount(participantPreview.count),
            })}
          />
        ) : null}
        {showProgress && progress?.enrolled ? (
          <div className="mt-4">
            <div className="flex items-center gap-2 text-sm text-foreground">
              <div className="flex min-w-0 flex-1 items-center">
                <ProgressBar
                  aria-label={tCommon("home.sections.progress")}
                  className="h-2 w-full"
                  label={false}
                  progress={percent}
                  theme="Neutral"
                />
              </div>
              <span className="shrink-0">{percent}%</span>
            </div>
          </div>
        ) : null}
      </div>
    </Link>
  );
}
