import { describe, expect, it } from "vitest";
import { isProtectedPath, loginPath, onboardingPath, safeNextPath } from "./routes";

describe("safeNextPath", () => {
  it.each([
    ["/", "/"],
    ["/me", "/me"],
    ["/shops/abc-towel/review", "/shops/abc-towel/review"],
    ["/search?q=%E6%AF%9B%E5%B7%BE&cat=towel", "/search?q=%E6%AF%9B%E5%B7%BE&cat=towel"],
    ["/shops/abc#reviews", "/shops/abc#reviews"],
    ["/search?q=https://example.com", "/search?q=https://example.com"],
    ["/a/../b", "/b"],
  ])("接受站內路徑 %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    "//evil.com",
    "///evil.com",
    "https://evil.com",
    "http://evil.com",
    "javascript:alert(1)",
    "evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "/\\/evil.com",
    "%2F%2Fevil.com",
    "/%2Fevil.com",
    "/%2F%2Fevil.com",
    "/%5Cevil.com",
    "/%5cevil.com",
    "/%252F%252Fevil.com",
    "/%25252F%25252Fevil.com",
    "/\t/evil.com",
    "/%09/evil.com",
    "/\n/evil.com",
    "/%0A/evil.com",
    "/%0D%0A/evil.com",
    "/.//evil.com",
    "/ /evil.com",
    "/%E0%A4%A",
    "",
    "/login",
    "/login?next=/me",
    "/auth/callback?code=x",
    "/onboarding",
  ])("擋下 %j", (input) => {
    expect(safeNextPath(input)).toBe("/");
  });

  it("非字串或太長回 fallback", () => {
    expect(safeNextPath(undefined)).toBe("/");
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath(["/me"])).toBe("/");
    expect(safeNextPath(`/${"a".repeat(600)}`)).toBe("/");
    expect(safeNextPath("//evil.com", "/me")).toBe("/me");
  });
});

describe("isProtectedPath", () => {
  it.each([
    ["/me", true],
    ["/me/export", true],
    ["/onboarding", true],
    ["/meow", false],
    ["/", false],
    ["/login", false],
    ["/shops/me", false],
  ])("%s → %s", (path, expected) => {
    expect(isProtectedPath(path)).toBe(expected);
  });
});

describe("loginPath / onboardingPath", () => {
  it("帶安全的 next", () => {
    expect(loginPath("/me")).toBe("/login?next=%2Fme");
    expect(onboardingPath("/shops/a")).toBe("/onboarding?next=%2Fshops%2Fa");
  });
  it("next 不安全或沒有就不帶", () => {
    expect(loginPath("https://evil.com")).toBe("/login");
    expect(loginPath(null)).toBe("/login");
    expect(onboardingPath(undefined)).toBe("/onboarding");
  });
});
