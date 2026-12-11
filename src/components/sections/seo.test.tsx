import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SAMPLE_SHOPS } from "@/lib/sample-data";
import type { Shop } from "@/lib/types";
import { JsonLd } from "./JsonLd";
import { ShopDescription } from "./ShopDescription";
import { googleMapsHref, serializeJsonLd, shopJsonLd, summarize } from "./seo";

const XSS = '</script><script>alert(1)</script><img src=x onerror="alert(2)">';
const shop: Shop = { ...SAMPLE_SHOPS[0], description: XSS, address: "雲林縣斗六市某路 1 號", website: "https://example.com" };

describe("店家介紹放 <script> 只會顯示成文字", () => {
  it("ShopDescription 純文字輸出", () => {
    const { container } = render(<ShopDescription title="店家介紹" text={XSS} />);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("<script>alert(1)</script>");
  });

  it("JSON-LD 跳脫後跑不出 script 標籤，且仍是合法 JSON", () => {
    const json = serializeJsonLd(shopJsonLd(shop, "https://x.test/shops/a"));
    expect(json).not.toMatch(/[<>&]/);
    expect(JSON.parse(json).description).toBe(XSS);
    const { container } = render(<JsonLd data={shopJsonLd(shop, "https://x.test/shops/a")} />);
    expect(container.querySelectorAll("script")).toHaveLength(1);
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("shopJsonLd", () => {
  it("LocalBusiness 有名稱、地址、縣市、網站", () => {
    const d = shopJsonLd(shop, "https://x.test/shops/a");
    expect(d["@type"]).toBe("LocalBusiness");
    expect(d.name).toBe(shop.name);
    expect(d.address).toMatchObject({ streetAddress: shop.address, addressRegion: "雲林縣", addressCountry: "TW" });
    expect(d.sameAs).toEqual(["https://example.com"]);
  });

  it("不合格的官網不放；純網店沒有地址", () => {
    const d = shopJsonLd({ ...shop, website: "javascript:alert(1)", is_online_only: true }, "https://x.test");
    expect(d.sameAs).toBeUndefined();
    expect(d.address).toBeUndefined();
  });
});

describe("googleMapsHref", () => {
  it("有 Google 地圖網址就用它", () => {
    expect(googleMapsHref({ ...shop, google_maps_url: "https://maps.app.goo.gl/abc" })).toBe("https://maps.app.goo.gl/abc");
  });
  it("不是地圖網域的網址不用，改用地址搜尋", () => {
    const h = googleMapsHref({ ...shop, google_maps_url: "https://evil.example/maps" });
    expect(h).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(decodeURIComponent(h!)).toContain(`${shop.name} ${shop.address}`);
  });
  it("純網店或沒地址不顯示", () => {
    expect(googleMapsHref({ ...shop, is_online_only: true })).toBeNull();
    expect(googleMapsHref({ ...shop, address: null, google_maps_url: null })).toBeNull();
  });
});

describe("summarize", () => {
  it("去換行、截斷", () => {
    expect(summarize("a\n\nb")).toBe("a b");
    expect(summarize("x".repeat(200), 10)).toHaveLength(10);
    expect(summarize("  ")).toBeUndefined();
  });
});
