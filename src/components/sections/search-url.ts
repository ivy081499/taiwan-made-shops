import { toSearchQuery, type SearchParams } from "@/lib/validation/search";
import { COPY } from "@/lib/copy";
import { DATA_SOURCE_FILTERS, ORIGIN_LEVELS, ORIGIN_VERIFICATIONS, SHOP_ROLES, type SortKey } from "@/lib/types";

// 搜尋頁的網址組合（純函式，vitest 測）。解析一律用 parseSearchParams，這裡只負責「組回去」。
// shop（只看某家店的商品）不在共用 parseSearchParams 裡，先在這裡補。

export type SearchState = SearchParams & { shop?: string };

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// 網址的 shop 參數：只收 slug 格式，其他當作沒填
export function parseShopParam(v: string | string[] | undefined): string | undefined {
  const s = (Array.isArray(v) ? v[0] : v)?.trim();
  return s && s.length <= 100 && SLUG.test(s) ? s : undefined;
}

// 還沒接位置：「距離」不開放，改回預設排序
export const STAGE1_SORTS: readonly SortKey[] = ["credibility", "newest"];
export function stageSort(sort: SortKey | undefined): SortKey | undefined {
  return sort && STAGE1_SORTS.includes(sort) ? sort : undefined;
}

// 商品模式不用縣市、角色、資料來源；店家模式不用 shop
function normalize(s: Partial<SearchState>): Partial<SearchState> {
  if (s.type === "products") return { ...s, county: undefined, roles: undefined, source: undefined };
  return { ...s, shop: undefined };
}

export function searchHref(s: Partial<SearchState>): string {
  const n = normalize(s);
  const u = new URLSearchParams(toSearchQuery(n));
  if (n.shop) u.set("shop", n.shop);
  const qs = u.toString();
  return qs ? `/search?${qs}` : "/search";
}

// 改任何條件時 page 回 1
export function changeHref(s: Partial<SearchState>, change: Partial<SearchState>): string {
  return searchHref({ ...s, ...change, page: 1 });
}

export function switchTypeHref(s: Partial<SearchState>, type: SearchState["type"]): string {
  return changeHref(s, { type });
}

// 清除全部篩選：留關鍵字、模式、排序
export function clearAllHref(s: Partial<SearchState>): string {
  return searchHref({ type: s.type, q: s.q, sort: s.sort });
}

export type FilterChip = { key: string; label: string; href: string };

// 已選條件列：每個條件一個可移除的標籤（關鍵字在搜尋框裡，不列）
export function activeChips(
  s: Partial<SearchState>,
  names: { categories?: Map<string, string>; shopName?: string } = {},
): FilterChip[] {
  const n = normalize(s);
  const out: FilterChip[] = [];
  if (n.source) out.push({ key: "source", label: DATA_SOURCE_FILTERS[n.source], href: changeHref(n, { source: undefined }) });
  for (const c of n.categories ?? [])
    out.push({
      key: `category:${c}`,
      label: names.categories?.get(c) ?? c,
      href: changeHref(n, { categories: n.categories!.filter((x) => x !== c) }),
    });
  if (n.county) out.push({ key: "county", label: n.county, href: changeHref(n, { county: undefined }) });
  for (const o of n.origins ?? [])
    out.push({
      key: `origin:${o}`,
      label: ORIGIN_LEVELS[o],
      href: changeHref(n, { origins: n.origins!.filter((x) => x !== o) }),
    });
  if (n.minVerify)
    out.push({
      key: "verify",
      label: verifyLabel(n.minVerify),
      href: changeHref(n, { minVerify: undefined }),
    });
  for (const r of n.roles ?? [])
    out.push({
      key: `role:${r}`,
      label: SHOP_ROLES[r],
      href: changeHref(n, { roles: n.roles!.filter((x) => x !== r) }),
    });
  if (n.shop)
    out.push({ key: "shop", label: names.shopName ?? n.shop, href: changeHref(n, { shop: undefined }) });
  return out;
}

export function verifyLabel(v: NonNullable<SearchState["minVerify"]>): string {
  if (v === "official") return `只看${ORIGIN_VERIFICATIONS.official}`;
  if (v === "evidence") return `${ORIGIN_VERIFICATIONS.evidence}以上`;
  return COPY.search.verifyAll;
}
