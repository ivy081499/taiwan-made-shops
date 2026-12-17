import "server-only";
import { getReviewCounts } from "./community-reviews";
import { createAnonClient } from "@/lib/supabase/server";
import { SAMPLE_SHOPS } from "@/lib/sample-data";
import { DEFAULT_SORT, PAGE_SIZE } from "@/lib/site";
import type { OriginVerification, Shop, ShopFilters } from "@/lib/types";

// 資料讀取：有 Supabase 環境變數就讀資料庫，沒有就用範例資料（同樣的篩選與排序規則）

const SHOP_COLUMNS =
  "id, slug, name, roles, description, categories, county, address, google_maps_url, latitude, longitude, website, is_online_only, origin_levels, origin_verification, tax_id, company_name, registered_address, data_sources, origin_note, evidence_url, confirmed_via, confirmed_at, status, created_at";

export type ShopPage = { shops: Shop[]; total: number; page: number; pageSize: number };

// 和 SQL 的 verify_rank 一樣：官方驗證 3、有證據 2、店家標示 1
export function verifyRank(v: OriginVerification) {
  return v === "official" ? 3 : v === "evidence" ? 2 : 1;
}

export function filterSampleShops(shops: Shop[], f: ShopFilters): Shop[] {
  const q = f.q?.toLowerCase();
  const out = shops.filter((s) => {
    if (s.status !== "published") return false;
    if (q && !`${s.name} ${s.company_name ?? ""} ${s.description ?? ""}`.toLowerCase().includes(q)) return false;
    if (f.categories?.length && !s.categories.some((c) => f.categories!.includes(c))) return false;
    if (f.county && s.county !== f.county) return false;
    if (f.roles?.length && !s.roles.some((r) => f.roles!.includes(r))) return false;
    if (f.origins?.length && !s.origin_levels.some((o) => f.origins!.includes(o))) return false;
    if (f.minVerify && verifyRank(s.origin_verification) < verifyRank(f.minVerify)) return false;
    if (f.source === "gov" && !s.data_sources.includes("gov_mit")) return false;
    if (f.source === "user" && !s.data_sources.includes("user")) return false;
    return true;
  });
  const sort = f.sort ?? DEFAULT_SORT;
  return out.sort((a, b) => {
    if (sort === "credibility") {
      const d = verifyRank(b.origin_verification) - verifyRank(a.origin_verification);
      if (d) return d;
    }
    return b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id);
  });
}

export async function searchShops(
  f: ShopFilters = {},
  { includeReviewCounts = false } = {},
): Promise<ShopPage & { reviewCounts?: Map<string, number> }> {
  const page = Math.max(1, f.page ?? 1);
  const offset = (page - 1) * PAGE_SIZE;
  const supabase = createAnonClient();

  if (!supabase) {
    const all = filterSampleShops(SAMPLE_SHOPS, f);
    const shops = all.slice(offset, offset + PAGE_SIZE);
    const reviewCounts = includeReviewCounts ? await getReviewCounts(shops.map((s) => s.id)) : undefined;
    return { shops, reviewCounts, total: all.length, page, pageSize: PAGE_SIZE };
  }

  const { data: hits, error } = await supabase.rpc("search_shops", {
    p_q: f.q || null,
    p_cats: f.categories?.length ? f.categories : null,
    p_county: f.county || null,
    p_origins: f.origins?.length ? f.origins : null,
    p_min_verify: f.minVerify ?? null,
    p_sort: f.sort ?? DEFAULT_SORT,
    p_limit: PAGE_SIZE,
    p_offset: offset,
    p_roles: f.roles?.length ? f.roles : null,
    p_source: f.source ?? null,
  });
  if (error) throw error;
  const rows = (hits ?? []) as { shop_id: string; total_count: number }[];
  if (!rows.length) return { shops: [], total: 0, page, pageSize: PAGE_SIZE };

  const ids = rows.map((r) => r.shop_id);
  const [{ data, error: e2 }, reviewCounts] = await Promise.all([
    supabase.from("shops").select(SHOP_COLUMNS).in("id", ids),
    includeReviewCounts ? getReviewCounts(ids) : undefined,
  ]);
  if (e2) throw e2;
  const byId = new Map((data as unknown as Shop[]).map((s) => [s.id, s]));
  return {
    reviewCounts,
    shops: ids.map((id) => byId.get(id)).filter((s): s is Shop => Boolean(s)),
    total: Number(rows[0].total_count),
    page,
    pageSize: PAGE_SIZE,
  };
}

// 商品卡片的店名、商品頁的所屬店家用：一次讀多家上架店家的摘要
export type ShopSummary = Pick<Shop, "id" | "slug" | "name" | "origin_levels" | "origin_verification" | "county" | "is_online_only">;
const SUMMARY_COLUMNS = "id, slug, name, origin_levels, origin_verification, county, is_online_only";

export async function getPublishedShopsByIds(ids: string[]): Promise<Map<string, ShopSummary>> {
  const unique = [...new Set(ids)].slice(0, 100);
  if (!unique.length) return new Map();
  const supabase = createAnonClient();
  let rows: ShopSummary[];
  if (!supabase) {
    rows = SAMPLE_SHOPS.filter((s) => s.status === "published" && unique.includes(s.id));
  } else {
    const { data, error } = await supabase.from("shops").select(SUMMARY_COLUMNS).in("id", unique).eq("status", "published");
    if (error) throw error;
    rows = (data ?? []) as unknown as ShopSummary[];
  }
  return new Map(rows.map((s) => [s.id, s]));
}

export async function getShopBySlug(slug: string): Promise<Shop | null> {
  const supabase = createAnonClient();
  if (!supabase) return SAMPLE_SHOPS.find((s) => s.slug === slug && s.status === "published") ?? null;

  const { data, error } = await supabase
    .from("shops")
    .select(SHOP_COLUMNS)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as Shop) ?? null;
}
