// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UserProfileLayout from "./UserProfilePage";

const layoutData = vi.hoisted(() => ({ username: "jobs_1" as string | null }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));
vi.mock("@/stores/authStore", () => ({
  useAuth: () => ({ user: null, profile: null }),
}));
vi.mock("./hooks/useUserProfileLayoutData", () => ({
  useUserProfileLayoutData: () => ({
    profile: layoutData.username
      ? { id: "22222222-2222-4222-8222-222222222222", username: layoutData.username, profile_public: false }
      : null,
    followingProfileCount: 0,
    loading: false,
    error: null,
  }),
}));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => undefined }));
vi.mock("@/components/navigation/PageTitle", () => ({
  useDynamicPageTitle: () => undefined,
  usePageTitleOverride: () => undefined,
}));
vi.mock("@/components/UserAvatar", () => ({ UserAvatar: () => null }));
vi.mock("@/components/social/FollowButton", () => ({ FollowButton: () => null }));
vi.mock("@/components/social/FollowerPreview", () => ({ FollowerPreview: () => null }));
vi.mock("@/components/social/FollowingListDialog", () => ({ FollowingListDialog: () => null }));
vi.mock("@/features/xp/XpStatPanel", () => ({ XpStatPanel: () => null }));
vi.mock("@/features/xp/XpActivity", () => ({ XpActivity: () => null }));
vi.mock("@/pages/account/AvatarSettingsRoute", () => ({ AvatarEditorModal: () => null }));
vi.mock("./components/EditProfileModal", () => ({ EditProfileModal: () => null }));
vi.mock("./components/ProfileBio", () => ({ ProfileBio: () => null }));
vi.mock("./components/UserProfileAchievementsSection", () => ({ UserProfileAchievementsSection: () => null }));
vi.mock("./components/UserProfileCoursesSection", () => ({ UserProfileCoursesSection: () => null }));
vi.mock("./components/UserProfileProjectsSection", () => ({ UserProfileProjectsSection: () => null }));

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Where() {
  const location = useLocation();
  return <output data-testid="where">{`${location.pathname}${location.search}${location.hash}`}</output>;
}

let cleanup: (() => void) | undefined;
beforeEach(() => {
  layoutData.username = "jobs_1";
});
afterEach(() => cleanup?.());

async function openAt(url: string): Promise<string> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  cleanup = () => {
    act(() => root.unmount());
    container.remove();
  };
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <Where />
        <Routes>
          <Route path="/:handle/*" element={<UserProfileLayout />} />
        </Routes>
      </MemoryRouter>,
    ),
  );
  return container.querySelector('[data-testid="where"]')!.textContent ?? "";
}

describe("old profile links are shown at their canonical URL", () => {
  it("drops the @ and keeps the query and hash", async () => {
    expect(await openAt("/@jobs_1?tab=projects#top")).toBe("/jobs_1?tab=projects#top");
  });

  it("handles the percent-encoded form", async () => {
    expect(await openAt("/%40jobs_1")).toBe("/jobs_1");
  });

  it("leaves a canonical URL alone", async () => {
    expect(await openAt("/jobs_1?tab=projects")).toBe("/jobs_1?tab=projects");
  });

  it("does not redirect a username that really starts with @", async () => {
    layoutData.username = "@foo";
    expect(await openAt("/%40foo")).toBe("/%40foo");
  });

  it("does not redirect when the profile is not found", async () => {
    layoutData.username = null;
    expect(await openAt("/@ghost")).toBe("/@ghost");
  });

  it("does not touch a link by profile id", async () => {
    const id = "22222222-2222-4222-8222-222222222222";
    expect(await openAt(`/${id}`)).toBe(`/${id}`);
  });
});
