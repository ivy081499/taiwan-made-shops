import { describe, expect, it } from "vitest";
import { parseSearchParams, toSearchQuery } from "./search";

describe("搜尋參數解析", () => {
  it("沒參數時給預設值", () => {
    expect(parseSearchParams({})).toEqual({
      type: "shops",
      q: undefined,
      categories: [],
      county: undefined,
      origins: [],
      roles: [],
      minVerify: undefined,
      sort: undefined,
      page: 1,
    });
  });

  it("正常參數照解析", () => {
    const p = parseSearchParams({
      type: "products",
      q: " 毛巾 ",
      category: ["towels", "socks"],
      county: "雲林縣",
      origin: "made_in_taiwan",
      role: "maker",
      verify: "evidence",
      sort: "newest",
      page: "3",
    });
    expect(p).toMatchObject({
      type: "products",
      q: "毛巾",
      categories: ["towels", "socks"],
      county: "雲林縣",
      origins: ["made_in_taiwan"],
      roles: ["maker"],
      minVerify: "evidence",
      sort: "newest",
      page: 3,
    });
  });

  it("亂塞參數不丟錯，丟掉不認得的值", () => {
    const p = parseSearchParams({
      type: "x",
      q: "a".repeat(500),
      category: ["../etc", "towels", "TOWELS"],
      county: "火星",
      origin: ["made_in_taiwan", "evil"],
      role: "admin",
      verify: "god",
      sort: "drop table",
      page: "-5",
    });
    expect(p).toEqual({
      type: "shops",
      q: undefined,
      categories: [],
      county: undefined,
      origins: ["made_in_taiwan"],
      roles: [],
      minVerify: undefined,
      sort: undefined,
      page: 1,
    });
  });

  it("% _ ' 當一般字保留（SQL 端會跳脫）", () => {
    expect(parseSearchParams({ q: "100%_'" }).q).toBe("100%_'");
  });

  it("頁碼不是數字回 1", () => {
    expect(parseSearchParams({ page: "abc" }).page).toBe(1);
    expect(parseSearchParams({ page: "1.5" }).page).toBe(1);
  });

  it("轉回網址參數可來回", () => {
    const raw = { q: "杯", category: ["drinkware"], origin: ["made_in_taiwan"], sort: "newest", page: "2" };
    const p = parseSearchParams(raw);
    const back = Object.fromEntries(
      [...new URLSearchParams(toSearchQuery(p)).entries()].reduce((m, [k, v]) => {
        m.set(k, [...(m.get(k) ?? []), v]);
        return m;
      }, new Map<string, string[]>()),
    );
    expect(parseSearchParams(back)).toEqual(p);
  });
});
