import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "./route";

const session = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/server", () => ({ getSessionUser: session }));

function withProfile(profile: unknown) {
  const maybeSingle = vi.fn().mockResolvedValue({ data: profile });
  const chain = { select: () => chain, eq: () => chain, maybeSingle };
  return { supabase: { from: () => chain }, user: { id: "u1" } };
}

beforeEach(() => vi.resetAllMocks());

it("沒登入回 null，且不快取", async () => {
  session.mockResolvedValue(null);
  const res = await GET();
  expect(await res.json()).toBeNull();
  expect(res.headers.get("Cache-Control")).toContain("no-store");
});

it("登入後回暱稱與角色", async () => {
  session.mockResolvedValue(withProfile({ display_name: "小台", role: "admin" }));
  expect(await (await GET()).json()).toEqual({ name: "小台", role: "admin" });
});

it("還沒設暱稱也算登入，顯示「會員」", async () => {
  session.mockResolvedValue(withProfile(null));
  expect(await (await GET()).json()).toEqual({ name: "會員", role: "user" });
});
