import { lazy, Suspense } from "react";
import { Navigate, useLocation, useParams } from "react-router";
import NotFound from "@/pages/NotFound";

// Public profile layout is rendered directly at /handle (canonical URL).
const UserProfileLayout = lazy(() => import("@/pages/users/user-profile"));

const RESERVED_HANDLES = new Set([
  "account", "achievements", "admin", "api", "assets", "auth", "avatar", "career",
  "career-tracks", "checkout", "claim", "cohorts", "components", "confirm-signup",
  "contests", "cora", "courses", "email", "email-assets", "email-preview", "feed",
  "hackathons", "images", "instructor", "instructors", "invites", "jobs", "leaderboard",
  "learn", "learning-path", "learning-principles", "login", "logo", "notifications",
  "oauth", "ocid-redirect", "projects", "search", "settings", "study", "u", "upgrade",
  "verify",
]);

/**
 * Top-level handle route. Canonical public profiles live at `/handle`.
 * - `/handle`, `/@handle` (old links) → render the profile.
 * - `/u/handle`                      → redirect to `/handle`.
 * - reserved                          → NotFound.
 */
export default function UserHandleRedirect() {
  const params = useParams<{ handle: string; "*": string }>();
  const location = useLocation();

  const raw = (params.handle ?? "").trim();
  if (!raw) return <NotFound />;

  const hasAt = raw.startsWith("@");
  const handle = (hasAt ? raw.slice(1) : raw).trim();
  if (!handle || RESERVED_HANDLES.has(handle.toLowerCase())) return <NotFound />;

  if (!/^\/u\//i.test(location.pathname)) {
    return (
      <Suspense fallback={null}>
        <UserProfileLayout />
      </Suspense>
    );
  }

  // /u/handle → /handle, preserving any subpath + query.
  const rest = (params["*"] ?? "").replace(/^\/+/, "");
  const encoded = encodeURIComponent(raw);
  const next = rest ? `/${encoded}/${rest}` : `/${encoded}`;
  return <Navigate to={`${next}${location.search || ""}`} replace />;
}
