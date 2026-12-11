import { describe, expect, it } from "vitest";
import { parseSearchParams } from "@/lib/validation/search";
import {
  activeChips,
  changeHref,
  clearAllHref,
  parseShopParam,
  searchHref,
  stageSort,
  switchTypeHref,
  type SearchState,
} from "./search-url";

const state = (raw: Record<string, string | string[]>, shop?: string): SearchState => ({
  ...parseSearchParams(raw),
  shop,
});

describe("searchHref", () => {
  it("沒有條件時是 /search", () => {
    expect(searchHref({})).toBe("/search");
  });

  it("條件轉回網址後再解析，結果一樣（可分享、可上一頁）", () => {
    const s = state({ q: "毛巾", category: ["towels", "socks"], origin: "made_in_taiwan", verify: "official", page: "3" });
    const back = parseSearchParams(Object.fromEntries(groupParams(searchHref(s))));
    expect(back).toEqual(parseSearchParams({ q: "毛巾", category: ["towels", "socks"], origin: "made_in_taiwan", verify: "official", page: "3" }));
  });

  it("商品模式帶 shop，店家模式不帶", () => {
    expect(searchHref({ type: "products", shop: "sample-towel" })).toBe("/search?type=products&shop=sample-towel");
    expect(searchHref({ type: "shops", shop: "sample-towel" })).toBe("/search");
  });

  it("商品模式不帶縣市與角色", () => {
    expect(searchHref({ type: "products", county: "臺北市", roles: ["maker"] })).toBe("/search?type=products");
  });
});

describe("changeHref", () => {
  it("改條件時 page 回 1", () => {
    const s = state({ q: "毛巾", page: "4" });
    expect(changeHref(s, { county: "雲林縣" })).not.toContain("page=");
  });

  it("切換店家／商品時 page 回 1、留關鍵字", () => {
    const s = state({ q: "毛巾", page: "2", role: "maker" });
    const href = switchTypeHref(s, "products");
    expect(href).toContain("type=products");
    expect(href).toContain("q=");
    expect(href).not.toContain("page=");
    expect(href).not.toContain("role=");
  });
});

describe("activeChips", () => {
  it("每個條件一個標籤，移除後其他條件還在", () => {
    const s = state({ category: ["towels", "socks"], origin: "made_in_taiwan", role: "maker" });
    const chips = activeChips(s, { categories: new Map([["towels", "毛巾"]]) });
    expect(chips.map((c) => c.label)).toEqual(["毛巾", "socks", "台灣製造", "製造商"]);
    const towel = chips[0].href;
    expect(towel).not.toContain("category=towels");
    expect(towel).toContain("category=socks");
    expect(towel).toContain("role=maker");
  });

  it("關鍵字不算條件；清除全部保留關鍵字", () => {
    const s = state({ q: "毛巾", county: "雲林縣" });
    expect(activeChips(s)).toHaveLength(1);
    expect(clearAllHref(s)).toBe(`/search?q=${encodeURIComponent("毛巾")}`);
  });
});

describe("parseShopParam", () => {
  it("只收 slug 格式", () => {
    expect(parseShopParam("sample-towel")).toBe("sample-towel");
    expect(parseShopParam(["abc", "def"])).toBe("abc");
    expect(parseShopParam("'; drop table")).toBeUndefined();
    expect(parseShopParam("%_")).toBeUndefined();
    expect(parseShopParam(undefined)).toBeUndefined();
    expect(parseShopParam("a".repeat(101))).toBeUndefined();
  });
});

describe("stageSort", () => {
  it("階段 1 評價與距離改回預設", () => {
    expect(stageSort("rating")).toBeUndefined();
    expect(stageSort("distance")).toBeUndefined();
    expect(stageSort("newest")).toBe("newest");
    expect(stageSort(undefined)).toBeUndefined();
  });
});

function groupParams(href: string): [string, string | string[]][] {
  const u = new URL(href, "http://x");
  const m = new Map<string, string[]>();
  u.searchParams.forEach((v, k) => m.set(k, [...(m.get(k) ?? []), v]));
  return [...m].map(([k, v]) => [k, v.length === 1 ? v[0] : v]);
}
