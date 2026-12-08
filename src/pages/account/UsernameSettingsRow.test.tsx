// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { UsernameSettingsRow } from "./UsernameSettingsRow";
import { updateProfileForUser } from "@/lib/profile";

const refreshProfile = vi.fn(async () => undefined);

vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/stores/authStore", () => {
  const value = {
    user: { id: "11111111-1111-4111-8111-111111111111" },
    profile: { id: "11111111-1111-4111-8111-111111111111", username: "admin_local" },
    refreshProfile: () => refreshProfile(),
  };
  return { useAuth: () => value };
});
vi.mock("@/lib/profile", () => ({ updateProfileForUser: vi.fn() }));
vi.mock("@/lib/queryClient", () => ({ queryClient: { invalidateQueries: vi.fn(async () => undefined) } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const suggestionsData = vi.hoisted(() => ({ value: [] as string[] }));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: suggestionsData.value }) }));
vi.mock("@/features/account/accountQueries", () => ({ usernameSuggestionsQueryOptions: vi.fn(() => ({})) }));

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let cleanup: (() => void) | undefined;
beforeEach(() => {
  vi.mocked(updateProfileForUser).mockResolvedValue({} as never);
  suggestionsData.value = [];
});
afterEach(() => { cleanup?.(); vi.clearAllMocks(); });

async function renderAndOpen() {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  cleanup = () => { act(() => root.unmount()); container.remove(); };
  await act(async () => root.render(<UsernameSettingsRow />));
  expect(container.textContent).toContain("admin_local");
  await act(async () => [...container.querySelectorAll("button")].find((b) => b.textContent === "settings.account.changeUsername")!.click());
}

const modal = () => document.querySelector<HTMLElement>('[data-slot="modal"]');
const input = () => modal()!.querySelector<HTMLInputElement>("input")!;
const confirm = () => act(async () => [...modal()!.querySelectorAll<HTMLButtonElement>('[data-slot="modal-actions"] button')].at(-1)!.click());
function type(value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), value);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("settings username row", () => {
  it("saves only a changed username and confirms with a toast", async () => {
    await renderAndOpen();
    type("admin_local2");
    await confirm();
    expect(updateProfileForUser).toHaveBeenCalledWith(expect.anything(), { username: "admin_local2" });
    expect(refreshProfile).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("profile.success.updated");
    expect(modal()).toBeNull();
  });

  it("closes without a request when nothing changed", async () => {
    await renderAndOpen();
    await confirm();
    expect(updateProfileForUser).not.toHaveBeenCalled();
    expect(modal()).toBeNull();
  });

  it("keeps the modal open with the taken-username message", async () => {
    vi.mocked(updateProfileForUser).mockRejectedValue(new Error('duplicate key value violates unique constraint "profiles_username_lower_key"'));
    await renderAndOpen();
    type("student2");
    await confirm();
    expect(modal()?.textContent).toContain("profile.errors.usernameTaken");
  });

  it("lists live suggestions without repeating the typed name and fills the input on pick", async () => {
    vi.useFakeTimers();
    try {
      suggestionsData.value = ["jobs", "jobs_1", "jobs_2"];
      await renderAndOpen();
      type("jobs");
      await act(async () => { vi.advanceTimersByTime(300); });
      // The list floats in a portal, outside the modal, so it must not push the modal's content.
      expect(modal()!.querySelector('[data-slot="dropdown-menu-content"]')).toBeNull();
      const items = () => [...document.querySelectorAll<HTMLElement>('[data-slot="dropdown-menu-item"]')];
      expect(items().map((item) => item.textContent)).toEqual(["jobs_1", "jobs_2"]);
      await act(async () => items().find((item) => item.textContent === "jobs_1")!.click());
      expect(input().value).toBe("jobs_1");
      expect(items()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows the invalid message when the database rejects the name", async () => {
    vi.mocked(updateProfileForUser).mockRejectedValue(new Error("profile_username_reserved"));
    await renderAndOpen();
    type("jobs");
    await confirm();
    expect(modal()?.textContent).toContain("profile.errors.usernameInvalid");
  });
});
