import { lessonText } from "@/features/learning/lessonCopy";
import { FileText } from "@phosphor-icons/react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { CurriculumSection } from "@/components/courses/CurriculumSection";
import { Action } from "@/components/ui/action";
import { Badge } from "@/components/ui/badge";
import {
  isLessonDraftForLearners,
  isVideoLessonUpdating,
} from "@/lib/lessonFormat";
import {
  formatDuration,
  type CourseLesson,
  type CourseSection,
} from "@/types/courses";

export interface CurriculumGroup {
  section: CourseSection;
  lessons: CourseLesson[];
}

function LessonRow({
  lesson,
  courseId,
  isPaidUpfront,
  translate,
}: {
  lesson: CourseLesson;
  courseId: string | null;
  isPaidUpfront: boolean;
  translate: (key: string, options?: Record<string, unknown>) => string;
}) {
  const description = lessonText(lesson.short_description).trim();
  const showPreviewBadge = isPaidUpfront && lesson.is_preview_free;
  const showDraftBadge = isLessonDraftForLearners(lesson);
  const showUpdatingBadge =
    !lesson.archived_at && lesson.published && isVideoLessonUpdating(lesson);

  return (
    <Action
      render={courseId ? <Link to={`/study/${courseId}/lesson/${lesson.id}`} /> : <div />}
      nativeButton={false}
      size="small"
      className={courseId ? undefined : "cursor-default hover:bg-transparent"}
      icon={<FileText aria-hidden weight="duotone" />}
      label={lessonText(lesson.title)}
      supportingText={description || undefined}
      multiline
      badge={
        showPreviewBadge || showDraftBadge || showUpdatingBadge ? (
          <span className="flex flex-wrap items-center gap-1">
            {showPreviewBadge ? (
              <Badge size="small" color="success">
                {translate("detail.courseDetail.previewLessonBadge")}
              </Badge>
            ) : null}
            {showDraftBadge ? (
              <Badge size="small" color="warning">
                {translate("detail.courseDetail.lessonDraftBadge")}
              </Badge>
            ) : null}
            {showUpdatingBadge ? (
              <Badge size="small" color="warning">
                {translate("learning.updating")}
              </Badge>
            ) : null}
          </span>
        ) : undefined
      }
      trailingGroup={
        lesson.duration_seconds > 0 ? (
          <span className="text-xs text-foreground-muted">
            {formatDuration(lesson.duration_seconds)}
          </span>
        ) : undefined
      }
    />
  );
}

interface CourseCurriculumProps {
  courseId?: string | null;
  visibleLessonGroups: CurriculumGroup[];
  isPaidUpfront: boolean;
  hasSections?: boolean;
}

export function CourseCurriculum({
  courseId = null,
  visibleLessonGroups,
  isPaidUpfront,
  hasSections = true,
}: CourseCurriculumProps) {
  const { t } = useTranslation("courses");
  const translate = (key: string, options?: Record<string, unknown>) =>
    String(t(key as never, options as never));

  return (
    <section className="flex flex-col gap-6">
      <h2 data-course-heading className="font-display text-foreground dark:text-[var(--neutral-200)]">
        {translate("detail.courseDetail.curriculum.title")}
      </h2>

      {visibleLessonGroups.length === 0 ? null : hasSections ? (
        <div className="flex flex-col overflow-hidden border-x border-b border-stroke-divider [&>section[data-open=false]:last-child>div:first-child]:border-b-0">
          {visibleLessonGroups.map(({ section, lessons: sectionLessons }, sectionIndex) => (
            <CurriculumSection
              key={section.id}
              partLabel={translate("detail.courseDetail.sectionLabel", { index: sectionIndex + 1 })}
              title={section.title}
              defaultOpen={sectionIndex === 0}
              headerClassName="border-stroke-divider bg-sidebar"
              bodyClassName="py-md"
            >
              {sectionLessons.map((lesson) => (
                <LessonRow key={lesson.id} lesson={lesson} courseId={courseId} isPaidUpfront={isPaidUpfront} translate={translate} />
              ))}
            </CurriculumSection>
          ))}
        </div>
      ) : (
        <div className="flex flex-col border border-stroke-divider px-lg py-md">
          {visibleLessonGroups.flatMap(({ lessons: sectionLessons }) => sectionLessons).map((lesson) => (
            <LessonRow
              key={lesson.id}
              lesson={lesson}
              courseId={courseId}
              isPaidUpfront={isPaidUpfront}
              translate={translate}
            />
          ))}
        </div>
      )}
    </section>
  );
}
