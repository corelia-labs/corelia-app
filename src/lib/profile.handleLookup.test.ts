import { beforeEach, describe, expect, it, vi } from "vitest";

const from = vi.fn();
vi.mock("@/lib/supabase", () => ({ supabase: { from: (...args: unknown[]) => from(...args) } }));
import { getPublicProfileByHandle } from "./profile";

function query(data: Record<string, unknown> | null) {
  const q = {
    select: vi.fn(() => q),
    or: vi.fn(() => q),
    limit: vi.fn(() => q),
    maybeSingle: vi.fn(async () => ({ data, error: null })),
  };
  return q;
}

beforeEach(() => from.mockReset());

describe("public profile lookup by handle", () => {
  it("looks a missing handle up at most twice, however many @ it starts with", async () => {
    from.mockImplementation(() => query(null));
    await expect(getPublicProfileByHandle(`${"@".repeat(32)}ghost`)).resolves.toBeNull();
    expect(from).toHaveBeenCalledTimes(2);
  });

  it("finds a legacy username that starts with @ on the first lookup", async () => {
    from.mockImplementation(() => query({ id: "p1", username: "@abc902" }));
    await getPublicProfileByHandle("@abc902");
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("matches a handle containing * exactly instead of as an ilike wildcard", async () => {
    const q = query(null);
    from.mockReturnValue(q);
    await getPublicProfileByHandle("a*b");
    const filter = String((q.or.mock.calls[0] as unknown[])[0]);
    expect(filter).toContain('username.eq."a*b"');
    expect(filter).not.toContain("ilike");
  });
});
