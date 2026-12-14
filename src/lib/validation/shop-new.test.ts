import { describe, expect, it } from "vitest";
import { googleMapsUrlOk, linkHostOk } from "./links";
import { newShopFormToObject, newShopSchema, randomShopSlug, toLinkRows, toShopRow } from "./shop-new";

function form(fields: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const one of [v].flat()) fd.append(k, one);
  return fd;
}

const BASE = {
  name: "測試毛巾行",
  roles: "store",
  categories: "towels",
  county: "臺北市",
  originLevels: "made_in_taiwan",
};

const parse = (extra: Record<string, string | string[]> = {}) =>
  newShopSchema.safeParse(newShopFormToObject(form({ ...BASE, ...extra })));

describe("社群與商店連結的網域", () => {
  it("官方網域的 https 連結可以", () => {
    expect(linkHostOk("instagram", "https://www.instagram.com/abc")).toBe(true);
    expect(linkHostOk("shopee", "https://shopee.tw/abc")).toBe(true);
    expect(linkHostOk("website", "https://example.com.tw/")).toBe(true);
  });
  it.each([
    ["instagram", "http://www.instagram.com/abc"],
    ["instagram", "https://instagram.com.evil.example/abc"],
    ["instagram", "https://evil.example/instagram.com"],
    ["facebook", "https://user:pw@facebook.com/x"],
    ["website", "https://example.com:8443/"],
    ["website", "javascript:alert(1)"],
  ] as const)("%s 擋 %s", (kind, url) => {
    expect(linkHostOk(kind, url)).toBe(false);
  });
  it("Google 地圖只收分享連結", () => {
    expect(googleMapsUrlOk("https://maps.app.goo.gl/abc123")).toBe(true);
    expect(googleMapsUrlOk("https://www.google.com/maps/place/x")).toBe(true);
    expect(googleMapsUrlOk("https://evil.example/maps")).toBe(false);
  });
});

describe("建議店家表單", () => {
  it("必填都有就通過，空字串變 null", () => {
    const r = parse();
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.taxId).toBeNull();
      expect(r.data.website).toBeNull();
    }
  });
  it("不能只選非台灣製造", () => {
    expect(parse({ originLevels: "not_taiwan" }).success).toBe(false);
    expect(parse({ originLevels: ["not_taiwan", "taiwan_brand"] }).success).toBe(true);
  });
  it("實體店要選縣市；網路商店不用", () => {
    expect(parse({ county: "" }).success).toBe(false);
    expect(parse({ county: "", isOnlineOnly: "on" }).success).toBe(true);
  });
  it("統編要 8 碼數字", () => {
    expect(parse({ taxId: "1234567" }).success).toBe(false);
    expect(parse({ taxId: "12345678" }).success).toBe(true);
  });
  it("http 或非官方網域的 IG 連結被擋", () => {
    expect(parse({ linkKind: "instagram", linkUrl: "http://instagram.com/a" }).success).toBe(false);
    expect(parse({ linkKind: "instagram", linkUrl: "https://instagram.evil.example/a" }).success).toBe(false);
    expect(parse({ linkKind: "instagram", linkUrl: "https://www.instagram.com/a" }).success).toBe(true);
  });
  it("類別最多 8 個", () => {
    const nine = Array.from({ length: 9 }, (_, i) => `c${i}`);
    expect(parse({ categories: nine }).success).toBe(false);
  });
});

describe("寫進資料庫的欄位", () => {
  it("一律未確認、店家標示、資料來源 user；網路商店清掉地址", () => {
    const r = parse({ isOnlineOnly: "on", county: "", address: "某路 1 號" });
    if (!r.success) throw new Error("應該通過");
    const row = toShopRow(r.data, "u1", "shop-abc");
    expect(row).toMatchObject({
      status: "published",
      origin_verification: "self_declared",
      data_sources: ["user"],
      is_verified: false,
      confirmed_via: null,
      created_by: "u1",
      county: null,
      address: null,
    });
    expect(row).not.toHaveProperty("website");
  });
  it("官網寫成路人提供的連結，重複網址只寫一次", () => {
    const r = parse({
      website: "https://example.com.tw/",
      linkKind: ["instagram", "instagram"],
      linkUrl: ["https://www.instagram.com/a", "https://www.instagram.com/a"],
    });
    if (!r.success) throw new Error("應該通過");
    const rows = toLinkRows(r.data, "s1", "u1");
    expect(rows.map((l) => l.kind)).toEqual(["website", "instagram"]);
    expect(rows.every((l) => l.source === "suggested")).toBe(true);
  });
  it("slug 是 shop- 加 10 碼", () => {
    expect(randomShopSlug()).toMatch(/^shop-[a-z0-9]{10}$/);
  });
});
