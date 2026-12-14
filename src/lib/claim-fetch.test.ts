import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { htmlToText, isPrivateIp, sameSite } from "./claim-fetch";

describe("防 SSRF：只抓那個連結網域底下的網址", () => {
  it("同網域或子網域可以", () => {
    expect(sameSite("https://www.instagram.com/abc", "https://www.instagram.com/p/xyz")).toBe(true);
    expect(sameSite("https://abc.com.tw/", "https://shop.abc.com.tw/post/1")).toBe(true);
  });
  it.each([
    "http://www.instagram.com/p/xyz",
    "https://instagram.com.evil.example/p",
    "https://evil.example/instagram.com",
    "https://user:pw@www.instagram.com/p",
    "https://www.instagram.com:8443/p",
    "file:///etc/passwd",
  ])("擋 %s", (u) => {
    expect(sameSite("https://www.instagram.com/abc", u)).toBe(false);
  });
  it("內網、本機、保留位址都擋", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1"])
      expect(isPrivateIp(ip)).toBe(true);
    expect(isPrivateIp("157.240.1.1")).toBe(false);
  });
});

it("HTML 轉純文字，去掉 script", () => {
  expect(htmlToText("<p>驗證碼 <b>AB12CD34</b></p><script>x='ZZZZ9999'</script>")).toBe("驗證碼 AB12CD34");
});
