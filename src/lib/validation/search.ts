import { z } from "zod";
import { COUNTIES, DATA_SOURCE_FILTERS, ORIGIN_LEVELS, ORIGIN_VERIFICATIONS, SHOP_ROLES, SORTS, type ShopFilters } from "@/lib/types";

// 搜尋網址參數 → 篩選條件（M4 驗收：亂塞參數不會 500）。
// 一律不丟錯：不認得的值直接丟掉，不合格的單值當作沒填。

type Raw = Record<string, string | string[] | undefined>;

const list = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? [v] : []).map((s) => s.trim()).filter(Boolean).slice(0, 30);
const first = (v: string | string[] | undefined) => list(v)[0];
const keysOf = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as [T, ...T[]];

const enumList = <T extends string>(allowed: Record<T, unknown>) =>
  z.array(z.string()).transform((xs) => [...new Set(xs)].filter((x): x is T => x in allowed));

const schema = z.object({
  type: z.enum(["shops", "products"]).catch("shops"),
  q: z.string().max(100).optional().catch(undefined),
  categories: z
    .array(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60))
    .catch([])
    .transform((xs) => [...new Set(xs)]),
  county: z.enum(COUNTIES).optional().catch(undefined),
  origins: enumList(ORIGIN_LEVELS),
  roles: enumList(SHOP_ROLES),
  minVerify: z.enum(keysOf(ORIGIN_VERIFICATIONS)).optional().catch(undefined),
  source: z.enum(keysOf(DATA_SOURCE_FILTERS)).optional().catch(undefined),
  sort: z.enum(keysOf(SORTS)).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});

export type SearchType = "shops" | "products";
export type SearchParams = ShopFilters & { type: SearchType; page: number };

// 網址參數名稱：q、type、category（可重複）、county、origin（可重複）、role（可重複）、verify、source、sort、page
export function parseSearchParams(raw: Raw): SearchParams {
  const r = schema.parse({
    type: first(raw.type),
    q: first(raw.q),
    categories: list(raw.category),
    county: first(raw.county),
    origins: list(raw.origin),
    roles: list(raw.role),
    minVerify: first(raw.verify),
    source: first(raw.source),
    sort: first(raw.sort),
    page: first(raw.page) ?? 1,
  });
  return r;
}

// 篩選條件 → 網址參數（分享、上一頁用）；改條件時呼叫端把 page 拿掉讓它回 1
export function toSearchQuery(p: Partial<SearchParams>): string {
  const u = new URLSearchParams();
  if (p.type && p.type !== "shops") u.set("type", p.type);
  if (p.q) u.set("q", p.q);
  p.categories?.forEach((c) => u.append("category", c));
  if (p.county) u.set("county", p.county);
  p.origins?.forEach((o) => u.append("origin", o));
  p.roles?.forEach((r) => u.append("role", r));
  if (p.minVerify) u.set("verify", p.minVerify);
  if (p.source) u.set("source", p.source);
  if (p.sort) u.set("sort", p.sort);
  if (p.page && p.page > 1) u.set("page", String(p.page));
  return u.toString();
}
