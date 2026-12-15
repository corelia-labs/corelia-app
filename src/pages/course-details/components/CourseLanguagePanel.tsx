import type { ReactNode } from "react";
import { ArrowUpRight, ListChecks } from "@phosphor-icons/react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { SectionCard, SectionHeader } from "@/components/SectionHeader";
import { UserAvatar } from "@/components/UserAvatar";
import { getCourseSupportedLocales } from "@/lib/courses";
import type { Course, CourseLesson } from "@/types/courses";
import type { ContentLocale } from "@/lib/locales";
import type { PublicProfile } from "@/types/database";
import i18n from "@/i18n";
import { instructorProfilePath } from "../utils/instructorProfilePath";

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 [overflow-wrap:anywhere]">
      <dt className="text-label-medium leading-[1.4] text-foreground-subtle">{label}</dt>
      <dd className="text-body-medium leading-[1.4] text-foreground">{children}</dd>
    </div>
  );
}

export function CourseLanguagePanel({
  course,
  instructor,
}: {
  course: Course;
  lessons: CourseLesson[];
  instructor?: Pick<PublicProfile, "id" | "role" | "username" | "full_name" | "avatar_url" | "avatar_seed" | "avatar_config"> | null;
}) {
  const { t } = useTranslation(["courses", "common"]);
  const translate = (key: string, options?: Record<string, unknown>) =>
    String(t(key as never, options as never));
  const translateCommon = (key: string, options?: Record<string, unknown>) =>
    String(t(`common:${key}` as never, options as never));

  const supportedLocales = getCourseSupportedLocales(course);

  const localeLabel = (loc: ContentLocale) => translateCommon(`language.${loc}`);

  const updatedAt = course.updated_at ? new Date(course.updated_at) : null;
  const lastUpdatedLabel =
    updatedAt && !Number.isNaN(updatedAt.getTime())
      ? i18n.language.startsWith("vi")
        ? `Tháng ${updatedAt.getMonth() + 1}, ${updatedAt.getFullYear()}`
        : updatedAt.toLocaleDateString(i18n.language, { month: "long", year: "numeric" })
      : null;

  const instructorPath = instructorProfilePath(instructor);

  return (
    <SectionCard aria-labelledby="course-info-title">
      <SectionHeader
        className="gap-2"
        titleId="course-info-title"
        icon={<ListChecks className="size-5 shrink-0 text-foreground-muted" weight="duotone" aria-hidden />}
        title={translate("detail.courseDetail.languagePanel.title")}
      />

      <dl className="flex flex-col gap-6">
        <InfoRow label={translate("detail.courseDetail.languagePanel.supportedLanguages")}>
          {supportedLocales.map(localeLabel).join(", ")}
        </InfoRow>
        {instructor?.full_name ? (
          <InfoRow label={translate("detail.courseDetail.languagePanel.instructor")}>
            {(() => {
              const identity = (
                <>
                  <UserAvatar
                    userId={instructor.id}
                    avatarUrl={instructor.avatar_url}
                    avatarSeed={instructor.avatar_seed}
                    avatarConfig={instructor.avatar_config}
                    alt={instructor.full_name}
                    fallback={instructor.full_name.charAt(0)}
                    size="Small"
                  />
                  <span className="min-w-0 flex-1 truncate">{instructor.full_name}</span>
                </>
              );
              return instructorPath ? (
                <Link to={instructorPath} className="flex items-center gap-2 hover:underline">
                  {identity}
                  <ArrowUpRight className="size-3 shrink-0 text-foreground-muted" aria-hidden />
                </Link>
              ) : (
                <div className="flex items-center gap-2">{identity}</div>
              );
            })()}
          </InfoRow>
        ) : null}
        {lastUpdatedLabel ? (
          <InfoRow label={translate("detail.courseDetail.languagePanel.lastUpdated")}>
            {lastUpdatedLabel}
          </InfoRow>
        ) : null}
      </dl>
    </SectionCard>
  );
}
