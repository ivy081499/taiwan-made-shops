// @vitest-environment node
import { NextRequest } from "next/server";
import { expect, test, vi } from "vitest";
import { updateSession } from "./lib/supabase/middleware";
import { searchShops } from "./lib/data/shops";

const getUser = vi.fn(async () => ({ data: { user: null } }));
vi.mock("@/lib/supabase/env", () => ({
  hasSupabase: true, SUPABASE_URL: "https://example.org", SUPABASE_ANON_KEY: "anon",
}));
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getUser } }) }));

test("首頁和搜尋跳過驗證，登入流程與保護頁仍驗證", async () => {
  for (const path of ["/", "/search?category=towels"]) {
    await updateSession(new NextRequest("https://example.org" + path));
  }
  expect(getUser).not.toHaveBeenCalled();
  for (const path of ["/auth/me", "/auth/logout", "/onboarding", "/me", "/admin"]) {
    const response = await updateSession(new NextRequest("https://example.org" + path));
    if (!path.startsWith("/auth")) expect(response.headers.get("location")).toContain("/login");
  }
  expect(getUser).toHaveBeenCalledTimes(5);
});

const read = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createAnonClient: () => ({
    rpc: async () => ({ data: ["b", "a"].map((shop_id) => ({ shop_id, total_count: 42 })) }),
    from: (table: string) => ({ select: () => ({ in: () => read(table) }) }),
  }),
}));

test("店家和評論數同步讀取，保留搜尋順序與總數", async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => { finish = resolve; });
  read.mockImplementation(async (table: string) => {
    await pending;
    return { data: table === "shops" ? [{ id: "a" }, { id: "b" }] : [{ shop_id: "b", review_count: 3 }] };
  });
  const result = searchShops({}, { includeReviewCounts: true });
  await Promise.resolve();
  expect(read).toHaveBeenCalledWith("shops");
  expect(read).toHaveBeenCalledWith("shop_review_stats");
  finish();
  const page = await result;
  expect(page.shops.map((s) => s.id)).toEqual(["b", "a"]);
  expect(page.total).toBe(42);
  expect(page.reviewCounts?.get("b")).toBe(3);
});
