import { describe, expect, it } from "vitest";
import { SAMPLE_SHOPS } from "@/lib/sample-data";
import { filterSampleShops } from "./shops";

const slugs = (f: Parameters<typeof filterSampleShops>[1]) => filterSampleShops(SAMPLE_SHOPS, f).map((s) => s.slug);

describe("範例資料的篩選與排序（和 SQL search_shops 同規則）", () => {
  it("預設用可信度排序：官方驗證 > 有證據 > 店家標示", () => {
    expect(slugs({})).toEqual(["sample-towel", "sample-kitchen", "sample-soap"]);
  });
  it("產地多選：任一符合就算", () => {
    expect(slugs({ origins: ["taiwan_brand", "processed_in_taiwan"] }).sort()).toEqual(["sample-kitchen", "sample-soap"]);
  });
  it("類別多選、角色、最低可信度", () => {
    expect(slugs({ categories: ["tableware"] })).toEqual(["sample-kitchen"]);
    expect(slugs({ roles: ["maker"] })).toEqual(["sample-towel"]);
    expect(slugs({ minVerify: "evidence" })).toEqual(["sample-towel", "sample-kitchen"]);
  });
  it("關鍵字比對店名與介紹", () => {
    expect(slugs({ q: "毛巾" })).toEqual(["sample-towel"]);
  });
});
