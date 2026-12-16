import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/env", () => ({ hasSupabase: true }));
const { devEmailLoginEnabled, enabledProviders } = await import("./providers");

describe("登入方式", () => {
  it("AUTH_PROVIDERS 明講才打開", () => {
    expect(enabledProviders("google")).toEqual({ google: true, line: false });
    expect(enabledProviders(undefined)).toEqual({ google: false, line: false });
  });
  it("開發用 Email 登入：正式環境永遠關閉", () => {
    const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;
    expect(devEmailLoginEnabled(env({ NODE_ENV: "development", DEV_EMAIL_LOGIN: "1" }))).toBe(true);
    expect(devEmailLoginEnabled(env({ NODE_ENV: "production", DEV_EMAIL_LOGIN: "1" }))).toBe(false);
    expect(devEmailLoginEnabled(env({ NODE_ENV: "development" }))).toBe(false);
  });
});
