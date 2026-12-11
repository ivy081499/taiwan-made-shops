import { describe, expect, it, vi } from "vitest";
import { SAMPLE_PRODUCTS } from "@/lib/sample-data";

vi.mock("server-only", () => ({}));
const { filterSampleProducts } = await import("./products");

const slugs = (f: Parameters<typeof filterSampleProducts>[1]) =>
  filterSampleProducts(SAMPLE_PRODUCTS, f).map((p) => p.slug);

describe("範例商品的篩選與排序（和 SQL search_products 同規則）", () => {
  it("預設可信度排序", () => {
    expect(slugs({})).toEqual(["sample-towel-bath", "sample-cutting-board"]);
  });
  it("最新排序", () => {
    expect(slugs({ sort: "newest" })).toEqual(["sample-towel-bath", "sample-cutting-board"]);
  });
  it("類別、產地、可信度、店家", () => {
    expect(slugs({ categories: ["cookware"] })).toEqual(["sample-cutting-board"]);
    expect(slugs({ origins: ["taiwan_brand"] })).toEqual([]);
    expect(slugs({ minVerify: "official" })).toEqual(["sample-towel-bath"]);
    expect(slugs({ shopId: "00000000-0000-4000-8000-000000000003" })).toEqual(["sample-cutting-board"]);
  });
  it("關鍵字比對名稱、品牌、型號", () => {
    expect(slugs({ q: "cb-30" })).toEqual(["sample-cutting-board"]);
  });
});
