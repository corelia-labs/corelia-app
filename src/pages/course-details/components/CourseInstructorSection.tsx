import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { skeletonRevealClass } from "@/components/loading/skeletonReveal";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { getPublicProfileById } from "@/lib/profile";
import { parseCourseInstructors } from "@/features/learning/courseInstructors";
import type { CourseInstructorRef } from "@/features/learning/types";
import { Briefcase, Cards, GithubLogo } from "@phosphor-icons/react";
import {
  Globe,
  Linkedin,
  Twitter,
  Youtube,
  Facebook,
  Instagram,
} from "lucide-react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import type { InstructorSocialLink, InstructorSocialPlatform, PublicProfile } from "@/types/database";
import type { CourseCoInstructorSnapshot } from "@/types/courses";
import { UserAvatar } from "@/components/UserAvatar";
import { Markdown } from "@/components/markdown/Markdown";
import { normalizeProfileUrlKey } from "@/pages/users/user-profile/utils/profileDisplay";
import { instructorProfilePath } from "../utils/instructorProfilePath";

interface CourseInstructorSectionProps {
  profile?: PublicProfile | null;
  instructors?: CourseInstructorRef[];
  coInstructors?: CourseCoInstructorSnapshot[];
  /** Published courses of the main instructor, shown as a stat on the card. */
  courseCount?: number;
  /** The course owner's profile is still loading. */
  profileLoading?: boolean;
}

function initials(name: string | null): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const first = parts[0]?.[0] ?? "";
  const last = parts[parts.length - 1]?.[0] ?? "";
  return `${first}${last}`.toUpperCase() || "?";
}

function SocialIcon({ platform }: { platform: InstructorSocialPlatform }) {
  switch (platform) {
    case "github":
      return <GithubLogo className="size-4" weight="duotone" aria-hidden />;
    case "linkedin":
      return <Linkedin className="size-4" aria-hidden />;
    case "twitter":
      return <Twitter className="size-4" aria-hidden />;
    case "youtube":
      return <Youtube className="size-4" aria-hidden />;
    case "facebook":
      return <Facebook className="size-4" aria-hidden />;
    case "instagram":
      return <Instagram className="size-4" aria-hidden />;
    default:
      return <Globe className="size-4" aria-hidden />;
  }
}

const PLATFORM_LABELS: Record<InstructorSocialPlatform, string> = {
  twitter: "Twitter / X",
  linkedin: "LinkedIn",
  github: "GitHub",
  youtube: "YouTube",
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  website: "Website",
  other: "Link",
};

function getSocialLabel(link: InstructorSocialLink): string {
  if (link.label && link.label.trim()) return link.label.trim();
  return PLATFORM_LABELS[link.platform] ?? "Link";
}

const CARD_FRAME = "relative flex flex-col gap-6 rounded-2xl bg-sidebar px-4 pb-6 pt-12 sm:flex-row sm:items-center sm:gap-8 sm:px-8 sm:py-6";

/** Placeholder with the same geometry as InstructorCard. */
function InstructorCardSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className={cn(CARD_FRAME, skeletonRevealClass())}>
      <span className="sr-only">{label}</span>
      <Skeleton className="aspect-[5/6] w-full shrink-0 rounded-none sm:w-[200px]" />
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-[34px] w-2/3" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-3/4" />
        </div>
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}

function InstructorCard({
  userId,
  avatarUrl,
  avatarSeed,
  avatarConfig,
  name,
  titleLabel,
  meta,
  bio,
  socialLinks,
  profileLink,
  courseCountLabel,
  tagLabel,
}: {
  userId: string;
  avatarUrl?: string | null;
  avatarSeed?: string | null;
  avatarConfig?: import("../../../../shared/avatarConfig").AvatarConfig | null;
  name: string;
  titleLabel: string;
  meta?: string;
  bio?: string;
  socialLinks?: InstructorSocialLink[];
  profileLink?: string;
  courseCountLabel?: string;
  tagLabel?: string;
}) {
  const statRows = [
    meta ? { key: "meta", icon: <Briefcase className="size-4 shrink-0 text-foreground-subtle" aria-hidden weight="duotone" />, text: meta } : null,
    courseCountLabel ? { key: "courses", icon: <Cards className="size-4 shrink-0 text-foreground-subtle" aria-hidden weight="duotone" />, text: courseCountLabel } : null,
  ].filter((row): row is NonNullable<typeof row> => row !== null);

  const avatar = (
    <UserAvatar
      userId={userId}
      avatarUrl={avatarUrl}
      avatarSeed={avatarSeed}
      avatarConfig={avatarConfig}
      alt={name}
      fallback={initials(name)}
      className="size-full rounded-none after:rounded-none"
      imageClassName="rounded-none"
      fallbackClassName="rounded-none"
    />
  );

  return (
    <div className={CARD_FRAME}>
      {tagLabel ? (
        <Badge size="xsmall" color="primary" className="absolute right-3 top-3 z-10">
          {tagLabel}
        </Badge>
      ) : null}
      <div className="aspect-[5/6] w-full shrink-0 overflow-hidden bg-surface-overlay sm:w-[200px]">
        {profileLink ? (
          <Link to={profileLink} tabIndex={-1} aria-hidden="true" className="block size-full transition-opacity hover:opacity-90">
            {avatar}
          </Link>
        ) : (
          avatar
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-heading-medium text-foreground sm:pr-28">
            {titleLabel}{" "}
            {profileLink ? (
              <Link to={profileLink} className="hover:underline">
                {name}
              </Link>
            ) : (
              name
            )}
          </h3>

          {bio ? (
            <div data-slot="instructor-bio" className="line-clamp-4 overflow-hidden">
              <Markdown
                content={bio}
                variant="bio"
                className="text-body-medium leading-[1.4] text-foreground dark:text-[var(--neutral-200)]"
              />
            </div>
          ) : null}

          {socialLinks && socialLinks.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-2">
              {socialLinks.map((link, idx) => (
                <a
                  key={idx}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface-base px-3 py-1 text-xs font-medium text-foreground-muted transition-colors hover:border-border hover:text-foreground"
                >
                  <SocialIcon platform={link.platform} />
                  {getSocialLabel(link)}
                </a>
              ))}
            </div>
          ) : null}
        </div>

        {statRows.length > 0 ? (
          <ul className="flex flex-col">
            {statRows.map((row) => (
              <li
                key={row.key}
                className="flex items-center gap-2.5 px-3 py-2 text-body-medium leading-[1.4] text-foreground last:min-h-10 not-last:border-b not-last:border-stroke-divider dark:text-[var(--neutral-200)]"
              >
                {row.icon}
                <span className="min-w-0 flex-1">{row.text}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

export function CourseInstructorSection({
  profile,
  coInstructors,
  instructors,
  courseCount,
  profileLoading,
}: CourseInstructorSectionProps) {
  const { t } = useTranslation("courses");
  const translate = (key: string, options?: Record<string, unknown>) =>
    String(t(key as never, options as never));
  const titleLabel = translate("detail.courseDetail.instructorLabel");

  const storedAttribution = instructors === undefined ? null : parseCourseInstructors(instructors);
  // Existing co-instructor visibility controls remain authoritative. Newly
  // accepted visible co-instructors must still appear after the one-time backfill.
  const hiddenIds = new Set((coInstructors ?? []).filter(item => item.show_on_course_page === false).map(item => item.id));
  const attributedIds = new Set(storedAttribution?.map(item => item.profile_id));
  const attribution: CourseInstructorRef[] | null = storedAttribution === null ? null : [
    ...storedAttribution.filter(item => !hiddenIds.has(item.profile_id)),
    ...(coInstructors ?? []).filter(item => !hiddenIds.has(item.id) && !attributedIds.has(item.id))
      .map((item, index) => ({ profile_id: item.id, order: storedAttribution.length + index })),
  ];
  const attributionQuery = useQuery({
    queryKey: ["learning-attribution", attribution?.map(item => item.profile_id) ?? []],
    queryFn: () => Promise.all((attribution ?? []).map(item => getPublicProfileById(item.profile_id))),
    enabled: attribution !== null && attribution.length > 0,
    staleTime: 30_000,
  });
  const coInstructorIds = (coInstructors ?? []).map((item) => item.id);
  const coInstructorProfilesQuery = useQuery({
    queryKey: ["course-co-instructor-avatars", coInstructorIds],
    queryFn: () => Promise.all(coInstructorIds.map((id) => getPublicProfileById(id))),
    enabled: attribution === null && coInstructorIds.length > 0,
    staleTime: 30_000,
  });
  const currentCoInstructorProfiles = new Map(
    (coInstructorProfilesQuery.data ?? [])
      .filter((item) => item != null)
      .map((item) => [item.id, item]),
  );
  if (attribution !== null) {
    if (attribution.length === 0) return null;
    return <section className="flex flex-col gap-6">
      {attributionQuery.isPending ? <InstructorCardSkeleton label={translate("learning.loading")} /> : null}
      {attributionQuery.isError ? <div role="alert"><p>{translate("learning.loadError")}</p><Button type="button" variant="cta" hierarchy="secondary" onClick={() => void attributionQuery.refetch()}>{translate("learning.retry")}</Button></div> : null}
      {attribution.map((item, index) => {
        const person = attributionQuery.data?.[index];
        if (!person) return null;
        const name = person.full_name?.trim() || translate("detail.courseDetail.instructor.fallbackName");
        return <InstructorCard key={item.profile_id} userId={person.id} avatarUrl={person.avatar_url} avatarSeed={person.avatar_seed} avatarConfig={person.avatar_config}
          name={name} titleLabel={titleLabel}
          meta={item.role_label} bio={person.instructor_bio?.trim() || person.bio?.trim()}
          courseCountLabel={courseCount && person.id === profile?.id ? translate("detail.courseDetail.instructorCourseCount", { count: courseCount }) : undefined}
          tagLabel={person.id === profile?.id ? translate("detail.courseDetail.mainInstructorTag") : undefined}
          profileLink={instructorProfilePath(person)} />;
      })}
    </section>;
  }
  if (!profile) return profileLoading ? <InstructorCardSkeleton label={translate("learning.loading")} /> : null;
  const mainName = profile.full_name?.trim() || translate("detail.courseDetail.instructor.fallbackName");
  const mainMeta = [profile.instructor_headline, profile.instructor_organization]
    .filter(Boolean)
    .join(" • ");
  const mainBio = profile.instructor_bio?.trim() || profile.bio?.trim();

  const mainSocialLinks: InstructorSocialLink[] = [...(profile.instructor_social_links ?? [])];
  const mainWebsite = profile.instructor_website?.trim() || profile.website?.trim();
  if (mainWebsite) {
    const websiteKey = normalizeProfileUrlKey(mainWebsite);
    const alreadyHas = mainSocialLinks.some(
      (l) => normalizeProfileUrlKey(l.url) === websiteKey,
    );
    if (!alreadyHas) {
      mainSocialLinks.push({ platform: "website", url: mainWebsite });
    }
  }

  const visibleCoInstructors = (coInstructors ?? []).filter(
    (p) => p.show_on_course_page !== false,
  );
  return (
    <section className="flex flex-col gap-6">
      <InstructorCard
        userId={profile.id}
        avatarUrl={profile.avatar_url}
        avatarSeed={profile.avatar_seed} avatarConfig={profile.avatar_config}
        name={mainName}
        titleLabel={titleLabel}
        meta={mainMeta}
        bio={mainBio}
        socialLinks={mainSocialLinks}
        profileLink={instructorProfilePath(profile)}
        tagLabel={translate("detail.courseDetail.mainInstructorTag")}
        courseCountLabel={
          courseCount ? translate("detail.courseDetail.instructorCourseCount", { count: courseCount }) : undefined
        }
      />

      {visibleCoInstructors.map((p) => {
        const currentProfile = currentCoInstructorProfiles.get(p.id);
        const label =
          currentProfile?.full_name?.trim() ||
          (p.name ?? "").trim() ||
          translate("detail.courseDetail.coInstructors.fallbackName");
        const meta = [p.headline, p.organization].filter(Boolean).join(" • ");
        const coSocialLinks: InstructorSocialLink[] = p.website?.trim()
          ? [{ platform: "website", url: p.website }]
          : [];

        return (
          <InstructorCard
            key={p.id}
            userId={p.id}
            avatarUrl={currentProfile?.avatar_url ?? p.avatar_url}
            avatarSeed={currentProfile?.avatar_seed ?? p.avatar_seed}
            avatarConfig={currentProfile?.avatar_config ?? p.avatar_config}
            name={label}
            titleLabel={titleLabel}
            meta={meta}
            bio={p.bio?.trim()}
            socialLinks={coSocialLinks}
            profileLink={instructorProfilePath(currentProfile)}
          />
        );
      })}
    </section>
  );
}
