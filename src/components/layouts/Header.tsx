import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Action } from "@/components/ui/action";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate, NavLink, useLocation } from "react-router";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { MenuIcon, Search } from "lucide-react";
import { UserCircle, Gear, UserSwitch, Sun, Moon, CircleHalf, MagnifyingGlass } from "@phosphor-icons/react";
import { IconToggle } from "@/components/ui/toggle";
import { setThemeWithTransition } from "@/lib/themeTransition";
import { UserAvatar } from "@/components/UserAvatar";
import { User } from "@/components/ui/user";
// import { XpRankBadge } from "@/features/xp/XpRankBadge";
// import { XpBadge } from "@/features/xp/XpBadge";
// import { getXpTotals } from "@/lib/xp";
import { useAuth } from "@/stores/authStore";
import { ShowForRole } from "@/components/auth/ShowForRole";
import { ROLE_GROUPS } from "@/config/roles";
import { useTranslation } from "react-i18next";
// import { useOCAuth } from "@opencampus/ocid-connect-js";
// import OpenCampusConnectDialog from "@/components/layouts/OpenCampusConnectDialog";
import { NotificationBell } from "@/components/layouts/NotificationBell";
import { AppHeaderBar } from "@/components/layouts/AppHeaderBar";
import { useTheme } from "next-themes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItemContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownSuggestionContent,
  DropdownSuggestionGroup,
  DropdownSuggestionGroupLabel,
  DropdownSuggestionInput,
  DropdownSuggestionItem,
  DropdownSuggestionList,
  DropdownSuggestions,
} from "@/components/ui/dropdown-menu";
import {
  searchResultsQueryOptions,
  trendingSearchesQueryOptions,
} from "@/features/search/searchQueries";
import { logSearchQuery } from "@/lib/search";
import { prefetchRouteChunk } from "@/lib/routePrefetch";
import { appPath } from "@/lib/appUrl";

const RECENT_SEARCHES_KEY = "corelia.recentSearches.v1";
const MAX_RECENT_SEARCHES = 8;
const MAX_SUGGESTIONS = 8;
const SEARCH_GROUP_LABEL_CLASS =
  "px-md pb-xs pt-md font-body text-label-small text-dropdown-supporting";
const SEARCH_NOTE_CLASS = "px-md py-md font-body text-body-small text-dropdown-supporting";

function readRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === "string")
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function writeRecentSearches(items: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

function addRecentSearch(query: string) {
  const q = query.trim();
  if (!q) return;
  const curr = readRecentSearches();
  const next = [
    q,
    ...curr.filter((x) => x.toLowerCase() !== q.toLowerCase()),
  ].slice(0, MAX_RECENT_SEARCHES);
  writeRecentSearches(next);
}

export default function Header({ publicUI = false }: { publicUI?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isAuthenticated,
    profile,
    authInitialized,
    signOut,
    user,
  } = useAuth();
  const { t, i18n } = useTranslation("common");
  const { t: tAccount } = useTranslation("account");
  // const { isInitialized, authState, ocAuth } = useOCAuth();
  const { resolvedTheme, theme, setTheme } = useTheme();
  const isDarkMode = resolvedTheme === "dark";
  const isSearchRoute = location.pathname === "/search" || location.pathname === "/search/";
  const searchRouteKey = isSearchRoute ? `${location.pathname}${location.search}` : null;
  const initialSearchText = searchRouteKey === null
    ? ""
    : new URLSearchParams(location.search).get("q") ?? "";
  // const [ocConnectOpen, setOcConnectOpen] = useState(false);
  // const [ocConnectLoading, setOcConnectLoading] = useState(false);
  // const [ocConnectError, setOcConnectError] = useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchText, setSearchText] = useState(initialSearchText);
  const [debouncedSearchText, setDebouncedSearchText] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [previousSearchRouteKey, setPreviousSearchRouteKey] = useState(searchRouteKey);
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readRecentSearches(),
  );
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  // Trending suggestions only render in the open search panel; do not fetch them on every page load.
  const trendingQuery = useQuery({ ...trendingSearchesQueryOptions(), enabled: searchOpen });
  const suggestionsQuery = useQuery(
    searchResultsQueryOptions(debouncedSearchText, MAX_SUGGESTIONS, searchOpen, publicUI ? i18n.language : undefined),
  );
  const logSearchMutation = useMutation({ mutationFn: logSearchQuery });
  const trending = trendingQuery.data ?? [];
  const suggestions = suggestionsQuery.data ?? [];
  const suggestionsLoading = Boolean(debouncedSearchText.trim()) && suggestionsQuery.isFetching;
  const suggestionsError = suggestionsQuery.error instanceof Error
    ? suggestionsQuery.error.message
    : suggestionsQuery.error ? t("search.errors.loadFailed") : null;

  if (previousSearchRouteKey !== searchRouteKey) {
    setPreviousSearchRouteKey(searchRouteKey);
    if (searchRouteKey !== null) {
      setSearchText(new URLSearchParams(location.search).get("q") ?? "");
      setSearchOpen(false);
    }
  }

  const metaName =
    typeof user?.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : typeof user?.user_metadata?.name === "string"
        ? user.user_metadata.name
        : null;
  const metaAvatar =
    typeof user?.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : typeof user?.user_metadata?.picture === "string"
        ? user.user_metadata.picture
        : null;

  const displayName = profile?.ocid
    ? profile.ocid
    : (profile?.full_name ??
      metaName ??
      profile?.id?.slice(0, 8) ??
      t("user.fallbackName"));
  const avatarUrl = profile ? profile.avatar_url : metaAvatar;
  const avatarFallback = (
    profile?.full_name ??
    metaName ??
    profile?.id ??
    user?.id ??
    "U"
  ).charAt(0);
  const isOcidConnected = Boolean(profile?.ocid);
  // TODO(figma-menu): Figma menu không có hàng XP, bỏ tạm; bật lại cùng JSX bên dưới
  // const xpQuery = useQuery({
  //   queryKey: ["xp", "total", user?.id],
  //   queryFn: async () => {
  //     return getXpTotals([user!.id]);
  //   },
  //   enabled: Boolean(user?.id),
  //   staleTime: 60_000,
  // });

  const accountDropdownItems = useMemo(
    () => [
      {
        to: profile?.username?.trim()
          ? `/${encodeURIComponent(profile.username.trim())}`
          : profile?.ocid?.trim()
            ? `/${encodeURIComponent(profile.ocid.trim())}`
            : profile?.id
              ? `/${encodeURIComponent(profile.id)}`
              : "/account/settings",
        label: t("header.personalProfile"),
        icon: <UserCircle weight="duotone" aria-hidden />,
      },
      // TODO(figma-menu): Figma menu chưa có mục Account, ẩn tạm; bật lại khi có thiết kế (cần import lại Shield)
      // {
      //   to: "/account/profile",
      //   label: t("nav.account"),
      //   icon: <Shield weight="duotone" aria-hidden />,
      // },
      {
        to: "/account/settings",
        label: tAccount("nav.settings.title"),
        icon: <Gear weight="duotone" aria-hidden />,
      },
    ],
    [profile, t, tAccount],
  );

  // const ocConnectDisabled = useMemo(() => {
  //   if (!isInitialized) return true;
  //   if (!ocAuth) return true;
  //   return false;
  // }, [isInitialized, ocAuth]);

  // async function handleOcConnect() {
  //   setOcConnectError(null);
  //   try {
  //     if (ocConnectDisabled) return;
  //     setOcConnectLoading(true);
  //     await ocAuth!.signInWithRedirect({ state: "corelia-ocid-connect" });
  //   } catch (e) {
  //     const message =
  //       e instanceof Error
  //         ? e.message
  //         : t("openCampusConnect.modal.startFailed");
  //     setOcConnectError(message);
  //     setOcConnectLoading(false);
  //   }
  // }

  // function handleOcLogoClick() {
  //   if (!isAuthenticated) return;
  //   if (isOcidConnected) {
  //     navigate("/account");
  //     return;
  //   }
  //   setOcConnectError(null);
  //   setOcConnectLoading(false);
  //   setOcConnectOpen(true);
  // }

  // The search form is hidden below md; close the list so it cannot outlive its input.
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(min-width: 768px)");
    const onChange = () => {
      if (!query.matches) setSearchOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearchText(searchText.trim()), 180);
    return () => window.clearTimeout(handle);
  }, [searchText]);

  async function handleSearchSubmit(query: string) {
    const q = query.trim();
    if (!q) return;
    addRecentSearch(q);
    setRecentSearches(readRecentSearches());
    setSearchOpen(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
    if (isAuthenticated) {
      logSearchMutation.mutate(q);
    }
  }

  return (
    <AppHeaderBar className="sticky top-0 z-40">
        <div className="flex items-center gap-2 sm:gap-4">
          <SidebarTrigger className="size-7 shrink-0 lg:hidden">
            <MenuIcon className="size-5" aria-hidden />
          </SidebarTrigger>
          <NavLink
            to="/"
            className="flex h-10 items-center gap-2 text-sm font-medium"
            onPointerEnter={() => prefetchRouteChunk("/")}
            onFocus={() => prefetchRouteChunk("/")}
          >
            <img
              src={
                isDarkMode
                  ? appPath("/logo/coreliaacademy-horizontal-onblack-mono.svg")
                  : appPath("/logo/coreliaacademy-horizontal-onwhite-mono.svg")
              }
              alt="Corelia"
              width={126}
              height={36}
              className="h-9 w-auto"
            />
          </NavLink>
        </div>

        {/* <form
          className="hidden flex-1 items-center justify-center md:flex"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSearchSubmit(searchText);
          }}
        >
          <div ref={searchWrapRef} className="relative w-full max-w-xl">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-muted"
              aria-hidden
            />
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onFocus={() => {
                const hasAnything =
                  searchText.trim().length > 0 ||
                  readRecentSearches().length > 0 ||
                  trending.length > 0;
                setSearchOpen(hasAnything);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setSearchOpen(false);
                }
              }}
              className="h-10 w-full rounded-full border border-border bg-surface-base pl-9 pr-3 text-sm text-foreground outline-hidden transition-colors placeholder:text-foreground-subtle focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15"
              placeholder={t("search.placeholder")}
              aria-label={t("search.placeholder")}
            />

            {searchOpen &&
            (searchText.trim().length > 0 ||
              recentSearches.length > 0 ||
              trending.length > 0 ||
              suggestionsLoading) ? (
              <div className="absolute left-0 right-0 top-[calc(100%+10px)] z-50 overflow-hidden rounded-xl border border-border bg-surface-overlay">
                <div className="scrollbar-design max-h-[60vh] overflow-auto p-2">
                  {searchText.trim() ? (
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-surface-raised"
                      onClick={() => void handleSearchSubmit(searchText)}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-foreground">
                          {t("search.suggest.searchFor", {
                            query: searchText.trim(),
                          })}
                        </div>
                        <div className="mt-0.5 text-xs text-foreground-muted">
                          {t("search.suggest.enterToSeeAll")}
                        </div>
                      </div>
                      <Search
                        className="size-4 text-foreground-muted"
                        aria-hidden
                      />
                    </button>
                  ) : null}

                  {!searchText.trim() ? (
                    <div className="grid gap-3 p-1">
                      {recentSearches.length ? (
                        <div>
                          <div className="px-2 py-1 text-xs font-medium text-foreground-muted">
                            {t("search.suggest.recent")}
                          </div>
                          <div className="grid">
                            {recentSearches.map((q) => (
                              <button
                                key={`recent:${q}`}
                                type="button"
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-surface-raised"
                                onClick={() => void handleSearchSubmit(q)}
                              >
                                <Search
                                  className="size-4 text-foreground-muted"
                                  aria-hidden
                                />
                                <span className="truncate text-foreground">
                                  {q}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {trending.length ? (
                        <div>
                          <div className="px-2 py-1 text-xs font-medium text-foreground-muted">
                            {t("search.suggest.trending")}
                          </div>
                          <div className="grid">
                            {trending.map((row) => (
                              <button
                                key={`trend:${row.query}`}
                                type="button"
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-surface-raised"
                                onClick={() =>
                                  void handleSearchSubmit(row.query)
                                }
                              >
                                <Search
                                  className="size-4 text-foreground-muted"
                                  aria-hidden
                                />
                                <span className="truncate text-foreground">
                                  {row.query}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : suggestionsLoading ? (
                    <div className="px-3 py-2 text-sm text-foreground-muted">
                      {t("status.loading")}
                    </div>
                  ) : suggestionsError ? (
                    <div className="px-3 py-2 text-sm text-foreground-muted">
                      {suggestionsError}
                    </div>
                  ) : suggestions.length ? (
                    <div className="mt-1 grid">
                      <div className="px-2 py-1 text-xs font-medium text-foreground-muted">
                        {t("search.suggest.suggestions")}
                      </div>
                      {suggestions.map((item) => (
                        <button
                          key={`${item.entity_type}:${item.entity_id}`}
                          type="button"
                          className="flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition-colors duration-150 hover:bg-surface-raised"
                          onClick={() => {
                            addRecentSearch(searchText.trim());
                            setRecentSearches(readRecentSearches());
                            setSearchOpen(false);
                            navigate(item.href);
                          }}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-foreground">
                              {item.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-foreground-muted">
                              <span className="rounded-full border border-border bg-surface-base px-2 py-0.5">
                                {t(
                                  `search.group.${item.entity_type}` as never,
                                  {
                                    defaultValue: item.entity_type,
                                  },
                                )}
                              </span>
                              {item.subtitle ? (
                                <span className="truncate">
                                  {item.subtitle}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </button>
                      ))}

                      <button
                        type="button"
                        className="mt-1 flex w-full items-center justify-center rounded-lg px-3 py-2 text-sm text-foreground-muted transition-colors duration-150 hover:bg-surface-raised"
                        onClick={() => void handleSearchSubmit(searchText)}
                      >
                        {t("search.suggest.viewAllResults")}
                      </button>
                    </div>
                  ) : (
                    <div className="px-3 py-2 text-sm text-foreground-muted">
                      {t("search.suggest.noQuickResults")}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </form> */}

        <form
          className="hidden min-w-0 flex-1 items-center justify-center md:flex xl:absolute xl:left-1/2 xl:w-[400px] xl:-translate-x-1/2 xl:flex-none"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSearchSubmit(searchText);
          }}
        >
          <DropdownSuggestions
            mode="none"
            value={searchText}
            onValueChange={(next, details) => {
              // Each row runs its own onClick; picking one must not overwrite the typed text.
              if (details.reason === "item-press") return;
              setSearchText(next);
              // Only typing opens the list; Escape clears the text and must leave it closed.
              if (details.reason === "input-change") {
                setSearchOpen(
                  next.trim().length > 0 ||
                    recentSearches.length > 0 ||
                    trending.length > 0,
                );
              }
            }}
            open={
              searchOpen &&
              (searchText.trim().length > 0 ||
                recentSearches.length > 0 ||
                trending.length > 0 ||
                suggestionsLoading)
            }
            onOpenChange={(nextOpen, details) => {
              // Clearing the query back to "" should return to Recent/Trending instead of closing the popup.
              if (!nextOpen && details.reason === "input-clear" && (recentSearches.length > 0 || trending.length > 0)) {
                return;
              }
              setSearchOpen(nextOpen);
            }}
          >
            <div
              ref={searchWrapRef}
              className="relative min-w-0 w-full max-w-[400px]"
            >
              <DropdownSuggestionInput
                render={
                  <Input
                    type="search"
                    variant="icon-leading"
                    onKeyDown={(e) => {
                      // Chrome clears a type="search" field on Escape and fires an input event that would reopen the list.
                      if (e.key === "Escape" && searchOpen) e.preventDefault();
                    }}
                    onFocus={() => {
                      const hasAnything =
                        searchText.trim().length > 0 ||
                        readRecentSearches().length > 0 ||
                        trending.length > 0;

                      setSearchOpen(hasAnything);
                    }}
                    placeholder={t("search.placeholder")}
                    aria-label={t("search.placeholder")}
                  />
                }
              />
            </div>
            <DropdownSuggestionContent anchor={searchWrapRef}>
              <DropdownSuggestionList className="max-h-[60vh]">
                {searchText.trim() ? (
                  <DropdownSuggestionItem
                    value={`search:${searchText.trim()}`}
                    onClick={() => void handleSearchSubmit(searchText)}
                  >
                    <DropdownMenuItemContent
                      leading={<MagnifyingGlass className="size-full" weight="duotone" aria-hidden />}
                      supportingText={t("search.suggest.enterToSeeAll")}
                    >
                      {t("search.suggest.searchFor", { query: searchText.trim() })}
                    </DropdownMenuItemContent>
                  </DropdownSuggestionItem>
                ) : null}

                {!searchText.trim() ? (
                  <>
                    {recentSearches.length ? (
                      <DropdownSuggestionGroup>
                        <DropdownSuggestionGroupLabel className={SEARCH_GROUP_LABEL_CLASS}>
                          {t("search.suggest.recent")}
                        </DropdownSuggestionGroupLabel>
                        {recentSearches.map((q) => (
                          <DropdownSuggestionItem
                            key={`recent:${q}`}
                            value={`recent:${q}`}
                            onClick={() => void handleSearchSubmit(q)}
                          >
                            <DropdownMenuItemContent
                              leading={<MagnifyingGlass className="size-full" weight="duotone" aria-hidden />}
                            >
                              {q}
                            </DropdownMenuItemContent>
                          </DropdownSuggestionItem>
                        ))}
                      </DropdownSuggestionGroup>
                    ) : null}

                    {trending.length ? (
                      <DropdownSuggestionGroup>
                        <DropdownSuggestionGroupLabel className={SEARCH_GROUP_LABEL_CLASS}>
                          {t("search.suggest.trending")}
                        </DropdownSuggestionGroupLabel>
                        {trending.map((row) => (
                          <DropdownSuggestionItem
                            key={`trend:${row.query}`}
                            value={`trend:${row.query}`}
                            onClick={() => void handleSearchSubmit(row.query)}
                          >
                            <DropdownMenuItemContent
                              leading={<MagnifyingGlass className="size-full" weight="duotone" aria-hidden />}
                            >
                              {row.query}
                            </DropdownMenuItemContent>
                          </DropdownSuggestionItem>
                        ))}
                      </DropdownSuggestionGroup>
                    ) : null}
                  </>
                ) : !suggestionsLoading && !suggestionsError && suggestions.length ? (
                  <DropdownSuggestionGroup>
                    <DropdownSuggestionGroupLabel className={SEARCH_GROUP_LABEL_CLASS}>
                      {t("search.suggest.suggestions")}
                    </DropdownSuggestionGroupLabel>
                    {suggestions.map((item) => (
                      <DropdownSuggestionItem
                        key={`${item.entity_type}:${item.entity_id}`}
                        value={`result:${item.entity_type}:${item.entity_id}`}
                        onClick={() => {
                          addRecentSearch(searchText.trim());
                          setRecentSearches(readRecentSearches());
                          setSearchOpen(false);
                          navigate(item.href);
                        }}
                      >
                        <DropdownMenuItemContent
                          supportingText={[
                            t(`search.group.${item.entity_type}` as never, {
                              defaultValue: item.entity_type,
                            }),
                            item.subtitle,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        >
                          {item.title}
                        </DropdownMenuItemContent>
                      </DropdownSuggestionItem>
                    ))}
                    <DropdownSuggestionItem
                      value="all"
                      onClick={() => void handleSearchSubmit(searchText)}
                    >
                      <DropdownMenuItemContent>
                        {t("search.suggest.viewAllResults")}
                      </DropdownMenuItemContent>
                    </DropdownSuggestionItem>
                  </DropdownSuggestionGroup>
                ) : null}
              </DropdownSuggestionList>
              {/* Notes are not options, so they stay outside the listbox. */}
              {searchText.trim() && suggestionsLoading ? (
                <div role="status" className={SEARCH_NOTE_CLASS}>{t("status.loading")}</div>
              ) : searchText.trim() && suggestionsError ? (
                <div role="status" className={SEARCH_NOTE_CLASS}>{suggestionsError}</div>
              ) : searchText.trim() && !suggestions.length ? (
                <div role="status" className={SEARCH_NOTE_CLASS}>
                  {t("search.suggest.noQuickResults")}
                </div>
              ) : null}
            </DropdownSuggestionContent>
          </DropdownSuggestions>
          {/* Autocomplete adds a hidden text input to the form; without a submit button Enter no longer submits. */}
          <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
        </form>

        <div className="flex items-center gap-2">
          {!isSearchRoute ? (
            <NavLink
              to="/search"
              aria-label={t("search.title")}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 md:hidden"
              onPointerEnter={() => prefetchRouteChunk("/search")}
              onFocus={() => prefetchRouteChunk("/search")}
            >
              <Search className="size-5" aria-hidden />
            </NavLink>
          ) : null}
          {!authInitialized ? (
            <div className="h-9 w-28 animate-pulse rounded-full bg-surface-raised md:h-10" />
          ) : isAuthenticated ? (
            <div className="flex items-center gap-lg md:gap-xl">
              <NotificationBell />
              <DropdownMenu
                open={accountMenuOpen}
                onOpenChange={setAccountMenuOpen}
              >
                <DropdownMenuTrigger
                  render={
                    <User
                      showDropdown={false}
                      state={accountMenuOpen ? "Clicked" : "Default"}
                      className={`group duration-150 focus-visible:ring-primary/20 max-md:[&>span[data-slot=user-label]]:hidden max-md:border-0 max-md:data-[state=Clicked]:bg-transparent ${isOcidConnected ? "text-primary" : "text-foreground"
                        }`}
                      avatar={
                        <UserAvatar
                          userId={profile?.id ?? user?.id}
                          avatarUrl={avatarUrl}
                          avatarSeed={profile?.avatar_seed} avatarConfig={profile?.avatar_config}
                          alt={displayName}
                          fallback={avatarFallback}
                          size="Medium"
                          className="transition-[box-shadow,background-color] group-hover/user:bg-surface-raised group-hover/user:ring-2 group-hover/user:ring-primary/20"
                        />
                      }
                    >
                      <span className="hidden max-w-48 truncate md:inline">
                        {displayName}
                      </span>
                    </User>
                  }
                />
                <DropdownMenuContent align="end" sideOffset={8} className="z-20 w-60 rounded-2xl border-dropdown-container-border bg-dropdown-surface p-2 shadow-sm">
                  {/* {user?.id ? <div className="flex items-center justify-between gap-2 px-3 py-2 text-sm"><span className="truncate font-medium">{displayName}</span><span className="flex shrink-0 flex-col items-end gap-1"><XpBadge total={xpQuery.data?.[user.id]} /><XpRankBadge total={xpQuery.data?.[user.id]} /></span></div> : null} */}
                  {accountDropdownItems.map((item) => (
                    <MenuPrimitive.Item
                      key={item.to}
                      onClick={() => setAccountMenuOpen(false)}
                      render={
                        <Action
                          variant="default"
                          size="small"
                          icon={item.icon}
                          label={item.label}
                          showActive={false}
                          showPressed
                          render={<NavLink to={item.to} />}
                          nativeButton={false}
                          onPointerEnter={() => prefetchRouteChunk(item.to)}
                          onFocus={() => prefetchRouteChunk(item.to)}
                        />
                      }
                    />
                  ))}
                  <DropdownMenuSeparator className="mx-0 my-md" />
                  <div className="flex items-center justify-between gap-lg px-2md py-2md font-body text-label-medium leading-5 tracking-[-0.005em] text-action-text">
                    {tAccount("settings.appearance.themeLabel")}
                    <MenuPrimitive.RadioGroup value={theme ?? "system"} className="flex items-center gap-md">
                      {([["light", Sun], ["dark", Moon], ["system", CircleHalf]] as const).map(([option, Icon]) => (
                        <MenuPrimitive.RadioItem
                          key={option}
                          value={option}
                          nativeButton
                          closeOnClick={false}
                          render={
                            <IconToggle
                              className="size-5 text-toggle-icon data-[pressed]:bg-transparent data-[pressed]:text-foreground"
                              aria-label={tAccount(`settings.appearance.${option}`)}
                              pressed={(theme ?? "system") === option}
                              onPressedChange={() => setThemeWithTransition(setTheme, option)}
                              icon={<Icon className="size-full" weight="duotone" aria-hidden />}
                            />
                          }
                        />
                      ))}
                    </MenuPrimitive.RadioGroup>
                  </div>
                  <ShowForRole roles={ROLE_GROUPS.admin}>
                    <MenuPrimitive.Item
                      onClick={() => setAccountMenuOpen(false)}
                      render={
                        <Action
                          variant="default"
                          size="small"
                          label={t("header.switchToAdmin")}
                          trailingGroup={<UserSwitch className="size-5" weight="duotone" aria-hidden />}
                          showActive={false}
                          showPressed
                          render={<NavLink to="/admin" />}
                          nativeButton={false}
                          onPointerEnter={() => prefetchRouteChunk("/admin")}
                          onFocus={() => prefetchRouteChunk("/admin")}
                        />
                      }
                    />
                  </ShowForRole>
                  <MenuPrimitive.Item
                    nativeButton
                    onClick={() => {
                      setAccountMenuOpen(false);
                      void signOut().then(() =>
                        navigate("/login", { replace: true }),
                      );
                    }}
                    render={
                      <Action
                        type="button"
                        variant="destructive"
                        size="small"
                        label={t("tabs.signOut")}
                        isActive={false}
                        showActive={false}
                        hoverAsActive
                        showPressed
                      />
                    }
                  />
                </DropdownMenuContent>
              </DropdownMenu>

              {/* {!isOcidConnected && (
                <button
                  type="button"
                  onClick={handleOcLogoClick}
                  className="hidden h-10 items-center justify-center gap-2 rounded-full border border-border bg-ocid-blue px-2.5 py-2 text-left text-sm cursor-pointer transition-colors duration-150 hover:opacity-90 md:inline-flex text-white"
                  aria-label={t("openCampusConnect.header.ariaLabel")}
                >
                  <img
                    src={appPath("/logo/OC-square-logo.svg")}
                    alt="Open Campus"
                    className="h-6 rounded-full"
                  />
                  <span>
                    Link <span className="font-bold">OCID</span>
                  </span>
                </button>
              )}

              <OpenCampusConnectDialog
                open={ocConnectOpen}
                onOpenChange={setOcConnectOpen}
                onConnect={() => void handleOcConnect()}
                disabled={ocConnectDisabled}
                loading={ocConnectLoading}
                error={ocConnectError ?? authState?.error?.message ?? null}
              /> */}
            </div>
          ) : (
            <NavLink
              to="/login"
              state={{ from: location }}
              className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-border bg-surface-base px-3 py-1.5 text-sm text-foreground transition-colors duration-150 hover:bg-surface-raised"
              onPointerEnter={() => prefetchRouteChunk("/login")}
              onFocus={() => prefetchRouteChunk("/login")}
            >
              {t("tabs.signIn")}
            </NavLink>
          )}
        </div>
    </AppHeaderBar>
  );
}
