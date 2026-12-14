// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORY_SLUGS, INDUSTRY_MAP, mapCategory } from "./industry-map";

// 從 0001 SQL 抓出小類（有 parent_slug 的那些）
function sqlSubcategories(): string[] {
  const sql = readFileSync(join(__dirname, "..", "supabase", "migrations", "0001_stage1_shops.sql"), "utf8");
  return [...sql.matchAll(/\('([a-z0-9-]+)',\s*'[^']*',\s*'daily-goods'/g)].map((m) => m[1]);
}

describe("industry-map", () => {
  it("CATEGORY_SLUGS 和 0001 SQL 的小類一致", () => {
    const sql = sqlSubcategories();
    expect(sql.length).toBeGreaterThan(10);
    expect([...CATEGORY_SLUGS].sort()).toEqual([...sql].sort());
  });

  it("對照表與關鍵字規則只用 SQL 裡有的小類", () => {
    const sql = new Set(sqlSubcategories());
    for (const entry of Object.values(INDUSTRY_MAP)) {
      expect(sql.has(entry.default)).toBe(true);
      for (const [, slug] of entry.rules ?? []) expect(sql.has(slug)).toBe(true);
    }
  });

  it.each([
    ["毛巾", "", "towels"],
    [" 織襪 ", "", "socks"],
    ["成衣", "上衣", "other"],
    ["沒看過的產業別", "", "other"],
    ["", "", "other"],
    ["家電", "分離式冷氣機-室外機", "large-appliances"],
    ["家電", "電子式塑膠扇", "small-appliances"],
    ["陶瓷", "建築陶瓷-I類-內裝地磚", "other"],
    ["陶瓷", "衛生陶瓷-洗面盆", "other"],
    ["陶瓷", "日用陶瓷-瓷製餐具", "tableware"],
    ["陶瓷", "青瓷茶壺", "tea-ware"],
    ["木竹製品", "六分琦楠線香", "pest-fragrance"],
    ["環保標章", "環保洗潔精", "household-cleaning"],
    ["環保標章", "台塩海洋環保禦膚洗手露", "personal-care"],
    ["環境用藥", "", "pest-fragrance"],
  ])("%s／%s → %s", (industry, name, want) => {
    expect(mapCategory(industry, name)).toBe(want);
  });

  it("產品名稱不影響沒有細分規則的產業別", () => {
    expect(mapCategory("毛巾", "茶杯造型毛巾")).toBe("towels");
  });
});
