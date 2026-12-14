import { CourseResources } from "@/components/courses/CourseResources";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invalidateLearningProgress } from "@/features/learning/invalidateLearningProgress";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { CaretRight } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { Tabs } from "@/components/ui/tabs";
import { instructorCoursesQueryOptions } from "@/features/courses/courseQueries";
import { toast } from "sonner";
import { useAuth } from "@/stores/authStore";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  checkAndIssueCertificate,
  courseHasCertificate,
  ensureEnrollmentForProgress,
  revertCourseCompletion,
  sortLessonsByCurriculum,
  syncCourseCompletion,
  type RevertCourseCompletionMode,
} from "@/lib/courses";
import { invokeCheckCourseCredential } from "@/lib/credentialsEdge";
import { isLessonPublishedForLearners } from "@/lib/lessonFormat";
import { useCourseLoad } from "./hooks/useCourseLoad";
import { useCourseEnrollmentAccess } from "./hooks/useCourseEnrollmentAccess";
import { useCourseProgress } from "./hooks/useCourseProgress";
import {
  CourseDetailError,
  CourseDetailLoading,
} from "./components/CourseDetailStates";
import { CourseDraftBanner } from "./components/CourseDraftBanner";
import { CourseHero } from "./components/CourseHero";
import { CourseLearningOutcomes } from "./components/CourseLearningOutcomes";
import { CourseSkills } from "./components/CourseSkills";
import { CourseDescription } from "./components/CourseDescription";
import {
  CourseCurriculum,
  type CurriculumGroup,
} from "./components/CourseCurriculum";
import { getCourseContentLessons } from "./utils/contentLessons";
import { CourseAccessPanel } from "./components/CourseAccessPanel";
import { CourseLanguagePanel } from "./components/CourseLanguagePanel";
import { CoursePartnerBrandPanel } from "./components/CoursePartnerBrandPanel";
import { CourseSponsorsPanel } from "./components/CourseSponsorsPanel";
import { CourseInstructorSection } from "./components/CourseInstructorSection";
import { CourseInstructorCourses } from "./components/CourseInstructorCourses";
import { CourseSimilarCourses } from "./components/CourseSimilarCourses";
import { useInstructorProfile } from "./hooks/useInstructorProfile";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useDynamicPageTitle } from "@/components/navigation/PageTitle";
import { FollowerPreview } from "@/components/social/FollowerPreview";
import { CourseCompletionCertificatePanel } from "@/components/courses/CourseCompletionCertificatePanel";
import type { CertificateIssueReason } from "@/lib/courses";
import { getYoutubeVideoId } from "@/types/courses";

export default function CourseDetail() {
  const queryClient = useQueryClient();
  const { t } = useTranslation("courses");
  const translate = useMemo(
    () => (key: string, options?: Record<string, unknown>) =>
      String(t(key as never, options as never)),
    [t],
  );
  const [activeTab, setActiveTab] = useState<"overview" | "instructor" | "similar">("overview");
  const completionSyncAttemptedRef = useRef<Set<string>>(new Set());
  const syncEpochRef = useRef(0);
  const [completionSyncing, setCompletionSyncing] = useState(false);
  const [completionJustSynced, setCompletionJustSynced] = useState(false);
  const [completionSyncError, setCompletionSyncError] = useState<string | null>(null);
  const [certificateIssuing, setCertificateIssuing] = useState(false);
  const [isIssuanceFlowActive, setIsIssuanceFlowActive] = useState(false);
  const [certificateJustIssued, setCertificateJustIssued] = useState(false);
  const [certificateIssueReason, setCertificateIssueReason] =
    useState<CertificateIssueReason | null>(null);
  const [certificateIssueError, setCertificateIssueError] = useState<string | null>(null);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, user, isAuthenticated } = useAuth();

  const courseLoad = useCourseLoad({
    idOrSlug: id,
    missingIdMessage: translate("detail.missingCourseId"),
    loadCourseErrorFallback: translate("detail.loadCourseErrorFallback"),
    viewer: user,
  });

  // V-09: Reset transient completion/issuance state when navigated to a different course
  useEffect(() => {
    syncEpochRef.current += 1;
    setCompletionJustSynced(false);
    setCertificateJustIssued(false);
    setCompletionSyncError(null);
    setCertificateIssueError(null);
    setCertificateIssueReason(null);
    setCompletionSyncing(false);
    setCertificateIssuing(false);
    setIsIssuanceFlowActive(false);
  }, [courseLoad.resolvedCourseId]);

  const access = useCourseEnrollmentAccess({
    resolvedCourseId: courseLoad.resolvedCourseId,
    profileId: profile?.id,
    viewer: user,
  });

  const lessons = courseLoad.lessons;
  const lessonsLoaded = !courseLoad.loading && !courseLoad.error;

  const progress = useCourseProgress({
    resolvedCourseId: courseLoad.resolvedCourseId,
    profileId: profile?.id,
    lessons,
    sections: courseLoad.sections,
    lastLessonId: access.enrollment?.last_lesson_id,
  });


  const syncCertificate = useCallback(async () => {
    const course = courseLoad.course;
    const courseId = courseLoad.resolvedCourseId;
    if (!course || course.is_updating || !courseId || !profile?.id || !isAuthenticated) {
      return null;
    }
    const currentEpoch = ++syncEpochRef.current;
    let phase: "completion" | "certificate" = "completion";
    let completionConfirmed = false;
    setCertificateIssueReason(null);
    setCertificateIssueError(null);
    setIsIssuanceFlowActive(true);
    try {
      const enrollment = await ensureEnrollmentForProgress(
        profile.id,
        courseId,
        new Date().toISOString(),
      );
      if (syncEpochRef.current !== currentEpoch) return null;
      if (enrollment) {
        access.setEnrolled(true);
        access.setEnrollment(enrollment);
      }
      setCompletionSyncing(true);
      setCompletionSyncError(null);
      const completion = await syncCourseCompletion(profile.id, courseId);
      if (syncEpochRef.current !== currentEpoch) return null;
      let baseEnrollment = enrollment ?? access.enrollment;
      const wasCompleted = Boolean(baseEnrollment?.completed_at);
      if (completion.completed) {
        completionConfirmed = true;
        const completedAt = completion.completed_at || baseEnrollment?.completed_at || new Date().toISOString();
        if (baseEnrollment) {
          baseEnrollment = { ...baseEnrollment, completed_at: completedAt };
          access.setEnrolled(true);
          access.setEnrollment(baseEnrollment);
        }
        setCompletionJustSynced(true);
      } else {
        if (completion.reason === "final_assignment_pending" || completion.reason === "course_updating") return null;
        setCompletionSyncError(
          completion.message || translate("detail.learn.completion.completionSyncFailed"),
        );
        return null;
      }
      setCompletionSyncing(false);
      phase = "certificate";
      const credentialCheck = await invokeCheckCourseCredential(courseId, undefined, {
        autoIssue: true,
      });
      if (syncEpochRef.current !== currentEpoch) return null;
      if (!wasCompleted && credentialCheck.reason === "oca_requires_manual_claim") {
        toast.success(translate("detail.courseDetail.ocaReady"), {
          action: {
            label: translate("detail.courseDetail.viewAchievements"),
            onClick: () => navigate("/achievements"),
          },
        });
      }
      if (!courseHasCertificate(course)) {
        return null;
      }
      setCertificateIssuing(true);
      const result = await checkAndIssueCertificate(profile.id, courseId);
      if (syncEpochRef.current !== currentEpoch) return null;
      setCertificateIssueReason(result.reason);
      if (result.issued) {
        const issuedAt = result.certificate_issued_at || new Date().toISOString();
        if (baseEnrollment) {
          access.setEnrolled(true);
          access.setEnrollment({ ...baseEnrollment, certificate_issued_at: issuedAt });
        }
        setCertificateJustIssued(true);
        if (result.reason === "issued") {
          void progress.refresh();
          toast.success(translate("detail.courseDetail.certificateIssuedSuccess"), {
            action: {
              label: translate("detail.courseDetail.viewCertificate"),
              onClick: () => navigate("/achievements"),
            },
          });
        }
      } else if (result.message) {
        setCertificateIssueError(result.message);
      }
      return result;
    } catch (err) {
      if (syncEpochRef.current !== currentEpoch) return null;
      const message = err instanceof Error
        ? err.message
        : translate("detail.courseDetail.claimCertificateFailed");
      if (phase === "certificate") setCertificateIssueError(message);
      else setCompletionSyncError(message);
      console.warn("[course-detail] certificate sync failed", {
        userId: profile.id,
        courseId,
        error: message,
      });
      return null;
    } finally {
      if (syncEpochRef.current === currentEpoch) {
        setCompletionSyncing(false);
        setCertificateIssuing(false);
        setIsIssuanceFlowActive(false);
      }
      if (completionConfirmed) await invalidateLearningProgress(queryClient, profile.id, courseId);
    }
  }, [
    queryClient,
    access,
    courseLoad.course,
    courseLoad.resolvedCourseId,
    isAuthenticated,
    profile?.id,
    progress,
    navigate,
    translate,
  ]);

  useEffect(() => {
    const course = courseLoad.course;
    const courseId = courseLoad.resolvedCourseId;
    if (!course || course.is_updating || !courseId || !profile?.id || !isAuthenticated) return;
    if (access.loading) return;
    if (progress.progressPercent < 100) return;
    if (access.enrollment?.completed_at && (!courseHasCertificate(course) || access.enrollment.certificate_issued_at)) {
      return;
    }

    const key = `${profile.id}:${courseId}`;
    if (completionSyncAttemptedRef.current.has(key)) return;
    completionSyncAttemptedRef.current.add(key);
    void syncCertificate();
  }, [
    access.enrollment,
    access.loading,
    courseLoad.course,
    courseLoad.resolvedCourseId,
    isAuthenticated,
    profile?.id,
    progress.progressPercent,
    syncCertificate,
  ]);

  const sortedLessons = useMemo(
    () => sortLessonsByCurriculum(lessons.filter(isLessonPublishedForLearners), courseLoad.sections),
    [lessons, courseLoad.sections],
  );
  const contentLessons = useMemo(() => getCourseContentLessons(sortedLessons), [sortedLessons]);
  const introLesson = useMemo(
    () =>
      contentLessons.find(
        (lesson) => lesson.youtube_url && getYoutubeVideoId(lesson.youtube_url),
      ) ?? null,
    [contentLessons],
  );
  const lessonsBySection = useMemo<CurriculumGroup[]>(
    () =>
      courseLoad.sections.map((section) => ({
        section,
        lessons: contentLessons.filter(
          (lesson) =>
            lesson.section_id === section.id,
        ),
      })),
    [courseLoad.sections, contentLessons],
  );
  const visibleLessonGroups = lessonsBySection.filter(
    ({ lessons: sectionLessons }) => sectionLessons.length > 0,
  );

  const curriculumCountLabel = translate("detail.courseDetail.lessonCount", {
    count: contentLessons.length,
  });

  const { profile: instructorProfile, loading: instructorLoading } = useInstructorProfile(courseLoad.course?.instructor_id);
  const { data: instructorCourses } = useQuery(
    instructorCoursesQueryOptions(courseLoad.course?.instructor_id, i18n.language),
  );
  const canReviewDraft =
    courseLoad.course &&
    !courseLoad.course.published &&
    profile &&
    (profile.role === "admin" ||
      (profile.role === "instructor" &&
        courseLoad.course.instructor_id === profile.id));

  usePageMeta({
    title: courseLoad.course?.title ?? undefined,
    description: courseLoad.course?.description ?? undefined,
    url: window.location.href,
  });
  useDynamicPageTitle(courseLoad.course?.title);

  const storedTotal = Number(courseLoad.course?.total_duration_seconds) || 0;
  // Header là thông tin tổng quan của toàn khoá; preview chỉ giới hạn curriculum.
  // Tổng này được DB trigger đồng bộ từ toàn bộ course_lessons.
  const displayTotalDuration = storedTotal;

  const courseCompleted = Boolean(access.enrollment?.completed_at || completionJustSynced);
  const isPublicEmptyCurriculum =
    courseLoad.course?.published === true &&
    lessonsLoaded &&
    sortedLessons.length === 0;
  const hasCourseCertificate = courseHasCertificate(courseLoad.course);
  const completionSynced = Boolean(access.enrollment?.completed_at || completionJustSynced);
  const certificateIssued = Boolean(
    access.enrollment?.certificate_issued_at || certificateJustIssued,
  );
  const achievementsPath = "/achievements";

  const handleEnroll = useCallback(async () => {
    const courseId = courseLoad.resolvedCourseId;
    if (!courseId) return;
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (!profile?.id) return;
    try {
      await access.runEnroll();
      const result = await progress.refresh();
      const sorted = result?.sorted ?? sortedLessons;
      const next = result?.next ?? sorted[0] ?? null;
      if (next) navigate(`/study/${courseId}/lesson/${next.id}`);
      else if (sorted[0])
        navigate(`/study/${courseId}/lesson/${sorted[0].id}`);
      else navigate(`/study/${courseId}`);
    } catch (e) {
      courseLoad.setError(
        e instanceof Error
          ? e.message
          : translate("detail.enrollErrorFallback"),
      );
    }
  }, [
    access,
    courseLoad,
    isAuthenticated,
    location,
    navigate,
    profile?.id,
    progress,
    sortedLessons,
    translate,
  ]);

  const handleContinue = useCallback(() => {
    const courseId = courseLoad.resolvedCourseId;
    if (!courseId) return;
    navigate(
      progress.nextLesson
        ? `/study/${courseId}/lesson/${progress.nextLesson.id}`
        : `/study/${courseId}`,
    );
  }, [courseLoad.resolvedCourseId, navigate, progress.nextLesson]);

  const handleEnrollClick = useCallback(() => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }
    void handleEnroll();
  }, [handleEnroll, isAuthenticated, location, navigate]);

  const handleRevert = useCallback(
    async (mode: RevertCourseCompletionMode) => {
      const courseId = courseLoad.resolvedCourseId;
      if (!courseId || !profile?.id) return;

      // Invalidate any in-flight completion/issuance sync immediately
      syncEpochRef.current += 1;
      setIsIssuanceFlowActive(false);
      setCompletionSyncing(false);
      setCertificateIssuing(false);
      setCertificateJustIssued(false);
      setCompletionSyncError(null);
      setCertificateIssueError(null);
      setCertificateIssueReason(null);

      await revertCourseCompletion(courseId, mode);
      setCompletionJustSynced(false);
      if (access.enrollment) {
        access.setEnrollment({
          ...access.enrollment,
          completed_at: null,
        });
      }
      const key = `${profile.id}:${courseId}`;
      completionSyncAttemptedRef.current.delete(key);
      await invalidateLearningProgress(queryClient, profile.id, courseId);
      await progress.refresh();
      toast.success(
        translate("detail.learn.completion.revertSuccess", {
          defaultValue: "Đã hoàn tác trạng thái hoàn thành khóa học.",
        }),
      );
    },
    [
      access,
      courseLoad.resolvedCourseId,
      profile?.id,
      progress,
      queryClient,
      translate,
    ],
  );

  if (courseLoad.loading) return <CourseDetailLoading />;
  if (courseLoad.error || !courseLoad.course)
    return <CourseDetailError message={courseLoad.error} />;

  const course = courseLoad.course;
  const hasAboutContent =
    Boolean(course.description?.trim()) ||
    (course.learning_outcomes ?? []).some((item) => item.trim()) ||
    (course.skills ?? []).some((item) => item.trim()) ||
    Boolean(course.is_external_aggregated);

  return (
    <div className="course-detail-page container-app pb-6 pt-0 sm:py-8">
      {canReviewDraft ? (
        <CourseDraftBanner
          courseId={courseLoad.resolvedCourseId ?? id ?? ""}
        />
      ) : null}

      <Breadcrumb className="mb-8">
        <BreadcrumbList className="gap-0 font-display text-sm font-semibold capitalize leading-5 tracking-[0.14px]">
          <BreadcrumbItem>
            <BreadcrumbLink className="inline-flex px-1 py-1.5 text-foreground">
              <Link to="/courses">{translate("common:home.allCourses")}</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="inline-flex p-2 text-foreground">
            <CaretRight aria-hidden weight="duotone" className="size-4" />
          </BreadcrumbSeparator>
          <BreadcrumbItem>
            <BreadcrumbPage className="inline-block px-1 py-1.5 font-display text-sm font-semibold leading-5 tracking-[0.14px]">
              {course.title}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px] xl:gap-x-12 xl:gap-y-8">
        <div className="min-w-0 xl:col-start-1 xl:row-start-1">
          <CourseHero
            course={course}
            enrollment={access.enrollment}
            isPaidUpfront={false}
            isFreeWithPaidCertificate={false}
            previewLessons={[]}
            displayTotalDuration={displayTotalDuration}
            curriculumCountLabel={curriculumCountLabel}
            introVideoUrl={introLesson?.youtube_url ?? null}
            introLessonPath={
              introLesson && courseLoad.resolvedCourseId
                ? `/study/${courseLoad.resolvedCourseId}/lesson/${introLesson.id}`
                : null
            }
            onCertificateClaimed={(issuedAt) =>
              access.setEnrollment(
                access.enrollment ? { ...access.enrollment, certificate_issued_at: issuedAt } : null,
              )
            }
          />

          {courseCompleted ? (
            <CourseCompletionCertificatePanel
              className="mt-4"
              hasCertificate={hasCourseCertificate}
              certificateIssued={certificateIssued}
              issuing={completionSyncing || certificateIssuing || isIssuanceFlowActive}
              issueReason={certificateIssueReason}
              issueError={completionSyncError || certificateIssueError}
              achievementsPath={achievementsPath}
              onRetry={
                !course.is_updating && (hasCourseCertificate || !completionSynced || completionSyncError)
                  ? () => void syncCertificate()
                  : undefined
              }
              onRevert={handleRevert}
            />
          ) : null}

          {course.published && courseLoad.resolvedCourseId ? (
            <div className="mt-4 flex flex-col items-end gap-2 empty:hidden">
              <FollowerPreview
                subject={{ type: "course", id: courseLoad.resolvedCourseId }}
                totalCount={course.follower_count ?? 0}
              />
            </div>
          ) : null}
        </div>

        <div className="order-3 min-w-0 xl:order-none xl:col-start-1 xl:row-start-2">
          <Tabs.Root
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as typeof activeTab)}
          >
            <Tabs.List level="3a" className="flex-wrap gap-2 pt-5">
              <Tabs.Tab value="overview">
                {translate("detail.courseDetail.tabs.overview")}
              </Tabs.Tab>
              <Tabs.Tab value="instructor">
                {translate("detail.courseDetail.tabs.instructor")}
              </Tabs.Tab>
              <Tabs.Tab value="similar">
                {translate("detail.courseDetail.tabs.similar")}
              </Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="overview" className="mt-8 flex flex-col gap-10">
              {hasAboutContent ? (
                <section className="flex flex-col gap-6">
                  <h2 data-course-heading className="font-display text-foreground dark:text-[var(--neutral-200)]">
                    {translate("detail.accessPanel.aboutCourse")}
                  </h2>
                  <div className="flex flex-col gap-8">
                    <CourseDescription
                      description={course.description ?? ""}
                      isExternalAggregated={course.is_external_aggregated}
                      externalSourceUrls={course.external_source_urls}
                      externalSourceAttributionNote={course.external_source_attribution_note}
                    />
                    <CourseLearningOutcomes outcomes={course.learning_outcomes ?? []} />
                    <CourseSkills skills={course.skills ?? []} />
                  </div>
                </section>
              ) : null}

              <CourseCurriculum
                courseId={courseLoad.resolvedCourseId}
                visibleLessonGroups={visibleLessonGroups}
                isPaidUpfront={false}
                isPreviewOnlyCurriculum={false}
                hasSections={courseLoad.course?.has_sections ?? true}
              />

              <CourseResources resources={course.course_resources} />
            </Tabs.Panel>

            <Tabs.Panel value="instructor" className="mt-8 flex flex-col gap-8">
              {instructorProfile || instructorLoading || course.instructors !== undefined ? (
                <CourseInstructorSection
                  profile={instructorProfile}
                  profileLoading={instructorLoading}
                  coInstructors={course.co_instructors ?? []}
                  instructors={course.instructors}
                  courseCount={instructorCourses?.length}
                />
              ) : null}
              <CourseInstructorCourses
                instructorId={course.instructor_id}
                excludeCourseId={course.id}
              />
            </Tabs.Panel>

            <Tabs.Panel value="similar" className="mt-8">
              <CourseSimilarCourses course={course} />
            </Tabs.Panel>
          </Tabs.Root>
        </div>

        <aside className="contents xl:sticky xl:top-4 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:flex xl:flex-col xl:gap-6 xl:self-start">
          <div className="order-1 empty:hidden lg:order-none">
            <CourseAccessPanel
              resolvedCourseId={courseLoad.resolvedCourseId}
              enrolled={access.enrolled}
              isPublicEmptyCurriculum={isPublicEmptyCurriculum}
              hasStarted={progress.hasStarted}
              nextLesson={progress.nextLesson}
              enrolling={access.enrolling}
              loading={access.loading}
              onContinue={handleContinue}
              onEnroll={handleEnrollClick}
              thumbnailUrl={course.thumbnail_url}
              courseTitle={course.title}
            />
          </div>
          <div className="order-2 empty:hidden lg:order-none">
            <CourseLanguagePanel
              course={course}
              lessons={lessons}
              instructor={course.instructors?.length === 0 ? null : instructorProfile}
            />
          </div>
          <div className="order-4 empty:hidden lg:order-none">
            <CoursePartnerBrandPanel course={course} />
          </div>
          <div className="order-5 empty:hidden lg:order-none">
            <CourseSponsorsPanel sponsors={course.sponsors} />
          </div>
        </aside>
      </div>
    </div>
  );
}
