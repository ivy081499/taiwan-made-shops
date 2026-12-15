import "server-only";
import { createAnonClient } from "@/lib/supabase/server";
import { SAMPLE_PRODUCTS, SAMPLE_SHOPS } from "@/lib/sample-data";

// sitemap.xml 用：只列上架的店家與商品（M5 驗收）
export type SitemapEntry = { slug: string; updated_at: string };

const LIMIT = 45000; // 單一 sitemap 上限 50000，留空間給靜態頁

export async function getPublishedShopSlugs(): Promise<SitemapEntry[]> {
  const supabase = createAnonClient();
  if (!supabase)
    return SAMPLE_SHOPS.filter((s) => s.status === "published").map((s) => ({ slug: s.slug, updated_at: s.created_at }));
  const { data, error } = await supabase
    .from("shops")
    .select("slug, updated_at")
    .eq("status", "published")
    .order("updated_at", { ascending: false })
    .limit(LIMIT);
  if (error) throw error;
  return (data ?? []) as SitemapEntry[];
}

export async function getPublishedProductSlugs(): Promise<SitemapEntry[]> {
  const supabase = createAnonClient();
  if (!supabase) {
    const shopOk = new Set(SAMPLE_SHOPS.filter((s) => s.status === "published").map((s) => s.id));
    return SAMPLE_PRODUCTS.filter((p) => p.status === "published" && shopOk.has(p.shop_id)).map((p) => ({
      slug: p.slug,
      updated_at: p.created_at,
    }));
  }
  // RLS 已擋掉所屬店家沒上架的商品。
  // 依 created_at 排：有 0006 的 products_published_newest 索引；依 updated_at 排 24 萬筆會超過匿名 3 秒上限、build 失敗
  const { data, error } = await supabase
    .from("products")
    .select("slug, updated_at")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) throw error;
  return (data ?? []) as SitemapEntry[];
}
