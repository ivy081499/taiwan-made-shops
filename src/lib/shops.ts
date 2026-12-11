import { createAnonClient } from "./supabase/server";
import { SAMPLE_SHOPS } from "./sample-data";
import type { Shop, ShopFilters } from "./types";

function matches(shop: Shop, f: ShopFilters) {
  if (f.q) {
    const q = f.q.toLowerCase();
    const text = `${shop.name} ${shop.description ?? ""}`.toLowerCase();
    if (!text.includes(q)) return false;
  }
  if (f.category && shop.category !== f.category) return false;
  if (f.county && shop.county !== f.county) return false;
  if (f.origin && shop.origin_level !== f.origin) return false;
  return true;
}

export async function getShops(filters: ShopFilters = {}): Promise<Shop[]> {
  const supabase = createAnonClient();
  if (!supabase) return SAMPLE_SHOPS.filter((s) => matches(s, filters));

  let query = supabase
    .from("shops")
    .select("*")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (filters.q) {
    // 去掉會破壞 PostgREST 篩選語法的字元
    const q = filters.q.replace(/[,()%*]/g, " ").trim();
    if (q) query = query.or(`name.ilike.%${q}%,description.ilike.%${q}%`);
  }
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.county) query = query.eq("county", filters.county);
  if (filters.origin) query = query.eq("origin_level", filters.origin);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Shop[];
}

export async function getShopBySlug(slug: string): Promise<Shop | null> {
  const supabase = createAnonClient();
  if (!supabase) return SAMPLE_SHOPS.find((s) => s.slug === slug) ?? null;

  const { data, error } = await supabase
    .from("shops")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw error;
  return (data as Shop) ?? null;
}
