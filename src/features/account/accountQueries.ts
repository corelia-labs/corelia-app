import { getConnectedIdentities } from "@/lib/auth";
import { getConnectedWallets } from "@/lib/walletConnections";
import { queryOptions } from "@tanstack/react-query";

import {
  countMintedCredentials,
  getNotificationPreferences,
} from "@/lib/notificationPreferences";
import { suggestUsernames } from "@/lib/profile";
import { keepPreviousDataForUser } from "@/lib/queryClient";
// TODO(legacy-account-cleanup): Xóa ở Lượt B
// import { listMyProjectsForAccount } from "@/lib/projects";

export const accountKeys = {
  all: ["account"] as const,
  // TODO(legacy-account-cleanup): Xóa ở Lượt B
  // projects: (userId: string) => [...accountKeys.all, "projects", userId] as const,
  notificationPreferences: (userId: string) =>
    [...accountKeys.all, "notification-preferences", userId] as const,
  mintedCredentialCount: (userId: string) =>
    [...accountKeys.all, "minted-credential-count", userId] as const,
  usernameSuggestions: (userId: string, base: string) =>
    [...accountKeys.all, "username-suggestions", userId, base] as const,
};

function privateMeta(userId: string) {
  return { scope: "private", userId, showInGlobalLoading: false } as const;
}

// TODO(legacy-account-cleanup): Xóa ở Lượt B
// export function accountProjectsQueryOptions(userId: string | undefined) {
//   return queryOptions({
//     queryKey: accountKeys.projects(userId || "missing"),
//     queryFn: () => listMyProjectsForAccount(),
//     enabled: Boolean(userId),
//     staleTime: 30_000,
//     meta: privateMeta(userId || "missing"),
//   });
// }

export function notificationPreferencesQueryOptions(userId: string | undefined) {
  return queryOptions({
    queryKey: accountKeys.notificationPreferences(userId || "missing"),
    queryFn: () => getNotificationPreferences(userId!),
    enabled: Boolean(userId),
    staleTime: 60_000,
    meta: privateMeta(userId || "missing"),
  });
}

export function mintedCredentialCountQueryOptions(
  userId: string | undefined,
  enabled: boolean,
) {
  return queryOptions({
    queryKey: accountKeys.mintedCredentialCount(userId || "missing"),
    queryFn: () => countMintedCredentials(userId!),
    enabled: Boolean(userId && enabled),
    staleTime: 60_000,
    meta: privateMeta(userId || "missing"),
  });
}

export function connectedIdentitiesQueryOptions(userId: string | undefined) {
  return queryOptions({
    queryKey: ["account", "identities", userId || "missing"],
    queryFn: getConnectedIdentities,
    enabled: Boolean(userId),
    meta: privateMeta(userId || "missing"),
  });
}

export function connectedWalletsQueryOptions(userId: string | undefined) {
  return queryOptions({
    queryKey: ["account", "wallets", userId || "missing"],
    queryFn: getConnectedWallets,
    enabled: Boolean(userId),
    meta: privateMeta(userId || "missing"),
  });
}

export function usernameSuggestionsQueryOptions(userId: string | undefined, base: string) {
  return queryOptions({
    queryKey: accountKeys.usernameSuggestions(userId || "missing", base),
    queryFn: () => suggestUsernames(base),
    enabled: Boolean(userId) && base.length >= 2,
    staleTime: 10_000,
    // Keep the previous list on screen while the next one loads (no flicker while typing).
    placeholderData: keepPreviousDataForUser(userId),
    meta: privateMeta(userId || "missing"),
  });
}
