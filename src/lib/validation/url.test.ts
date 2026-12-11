import { describe, expect, it } from "vitest";
import { safeExternalHref } from "./url";

describe("外部連結只收 https", () => {
  it("合格的 https 網址照原樣回傳", () => {
    expect(safeExternalHref("https://example.com.tw/shop?id=1")).toBe("https://example.com.tw/shop?id=1");
    expect(safeExternalHref("  https://shopee.tw/abc  ")).toBe("https://shopee.tw/abc");
  });
  it.each([
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "http://example.com",
    "https://user:pw@example.com",
    "https://example.com:8443/",
    "//example.com",
    "https://exa mple.com",
    "",
    null,
    undefined,
  ])("擋掉 %s", (u) => {
    expect(safeExternalHref(u)).toBeNull();
  });
  it("超過 500 字擋掉", () => {
    expect(safeExternalHref(`https://example.com/${"a".repeat(500)}`)).toBeNull();
  });
});
