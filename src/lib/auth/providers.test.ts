import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/env", () => ({ hasSupabase: true }));
const { devEmailLoginEnabled, enabledProviders } = await import("./providers");

describe("登入方式", () => {
  it("AUTH_PROVIDERS 明講才打開", () => {
    expect(enabledProviders("google")).toEqual({ google: true, line: false });
    expect(enabledProviders(undefined)).toEqual({ google: false, line: false });
  });
  it.each([
    ["development", undefined, "1", true],
    ["development", undefined, undefined, false],
    ["production", undefined, "1", false],
    ["production", "preview", "1", true],
    ["development", "preview", "1", true],
    ["production", "preview", undefined, false],
    ["production", "preview", "0", false],
    ["production", "production", "1", false],
    ["development", "production", "1", false],
  ] as const)(
    "開發用 Email 登入 NODE_ENV=%s VERCEL_ENV=%s DEV_EMAIL_LOGIN=%s → %s",
    (NODE_ENV, VERCEL_ENV, DEV_EMAIL_LOGIN, expected) => {
      expect(devEmailLoginEnabled({ NODE_ENV, VERCEL_ENV, DEV_EMAIL_LOGIN })).toBe(expected);
    },
  );
});
