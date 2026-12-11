import "server-only";
import { createAnonClient } from "@/lib/supabase/server";
import { SAMPLE_PRODUCTS, SAMPLE_SHOPS } from "@/lib/sample-data";
import { DEFAULT_SORT, PAGE_SIZE } from "@/lib/site";
import type { Product, ProductFilters } from "@/lib/types";
import { verifyRank } from "./shops";

// 商品讀取：有 Supabase 環境變數就讀資料庫（search_products 拿排序後的 id），沒有就用範例資料（同樣規則）

const PRODUCT_COLUMNS =
  "id, shop_id, slug, name, brand, model, category, description, origin_level, origin_verification, origin_note, product_url, price_twd, image_path, status, created_at";

export type ProductPage = { products: Product[]; total: number; page: number; pageSize: number };

export function filterSampleProducts(products: Product[], f: ProductFilters): Product[] {
  const q = f.q?.toLowerCase();
  const publishedShops = new Set(SAMPLE_SHOPS.filter((s) => s.status === "published").map((s) => s.id));
  const out = products.filter((p) => {
    if (p.status !== "published" || !publishedShops.has(p.shop_id)) return false;
    if (q && !`${p.name} ${p.brand ?? ""} ${p.model ?? ""} ${p.description ?? ""}`.toLowerCase().includes(q)) return false;
    if (f.categories?.length && !f.categories.includes(p.category)) return false;
    if (f.origins?.length && !f.origins.includes(p.origin_level)) return false;
    if (f.minVerify && verifyRank(p.origin_verification) < verifyRank(f.minVerify)) return false;
    if (f.shopId && p.shop_id !== f.shopId) return false;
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

export async function searchProducts(f: ProductFilters = {}): Promise<ProductPage> {
  const page = Math.max(1, f.page ?? 1);
  const offset = (page - 1) * PAGE_SIZE;
  const supabase = createAnonClient();

  if (!supabase) {
    const all = filterSampleProducts(SAMPLE_PRODUCTS, f);
    return { products: all.slice(offset, offset + PAGE_SIZE), total: all.length, page, pageSize: PAGE_SIZE };
  }

  const { data: hits, error } = await supabase.rpc("search_products", {
    p_q: f.q || null,
    p_cats: f.categories?.length ? f.categories : null,
    p_origins: f.origins?.length ? f.origins : null,
    p_min_verify: f.minVerify ?? null,
    p_shop_id: f.shopId ?? null,
    p_sort: f.sort ?? DEFAULT_SORT,
    p_limit: PAGE_SIZE,
    p_offset: offset,
  });
  if (error) throw error;
  const rows = (hits ?? []) as { product_id: string; total_count: number }[];
  if (!rows.length) return { products: [], total: 0, page, pageSize: PAGE_SIZE };

  const ids = rows.map((r) => r.product_id);
  const { data, error: e2 } = await supabase.from("products").select(PRODUCT_COLUMNS).in("id", ids);
  if (e2) throw e2;
  const byId = new Map((data as unknown as Product[]).map((p) => [p.id, p]));
  return {
    products: ids.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p)),
    total: Number(rows[0].total_count),
    page,
    pageSize: PAGE_SIZE,
  };
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const supabase = createAnonClient();
  if (!supabase) return filterSampleProducts(SAMPLE_PRODUCTS, {}).find((p) => p.slug === slug) ?? null;

  // RLS 只放行上架商品且所屬店家也上架；這裡再明確篩一次
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as Product) ?? null;
}

// 店家頁的商品區：照可信度排序，最多一頁
export async function getProductsByShop(shopId: string): Promise<Product[]> {
  return (await searchProducts({ shopId })).products;
}
