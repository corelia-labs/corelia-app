import { useTranslation } from "react-i18next";

import { Skeleton } from "@/components/ui/skeleton";
import { skeletonRevealClass } from "@/components/loading/skeletonReveal";
import { SettingsPage, SettingsSection } from "./SettingsLayout";

/** Cùng khung với SettingsRow: tiêu đề 22px, mô tả 20px, nút 32px. */
function SettingsRowSkeleton() {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-6">
      <div className="flex min-w-0 flex-col gap-2 md:flex-1">
        <Skeleton className="h-[22px] w-40" />
        <Skeleton className="h-5 w-full max-w-[360px]" />
      </div>
      <Skeleton className="h-8 w-36 shrink-0 self-end rounded-md md:self-start" />
    </div>
  );
}

const rows = (count: number) => Array.from({ length: count }, (_, index) => <SettingsRowSkeleton key={index} />);

/** Hai nhóm phụ thuộc hồ sơ: Tài khoản và Hồ sơ. */
export function SettingsAccountSkeleton() {
  const { t } = useTranslation("account");
  return (
    <>
      <SettingsSection title={t("settings.account.title")}>{rows(8)}</SettingsSection>
      <SettingsSection title={t("profile.tabs.info")}>{rows(1)}</SettingsSection>
    </>
  );
}

/** Cả trang, dùng khi mã của trang Cài đặt đang tải. */
export function SettingsPageSkeleton() {
  const { t } = useTranslation("account");
  return (
    <div className={skeletonRevealClass()} role="status" aria-busy="true">
      <span className="sr-only">Loading</span>
      <SettingsPage title={t("nav.settings.title")} subtitle={t("nav.settings.description")}>
        <SettingsAccountSkeleton />
      </SettingsPage>
    </div>
  );
}
