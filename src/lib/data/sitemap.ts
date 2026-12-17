import "server-only";
import { createAnonClient } from "@/lib/supabase/server";
import { SAMPLE_PRODUCTS, SAMPLE_SHOPS } from "@/lib/sample-data";

type SitemapEntry = { slug: string; updated_at: string };

function sampleRows(index: number) {
  const shops = SAMPLE_SHOPS.filter((s) => s.status === "published");
  if (index === 0) return shops;
  const ids = new Set(shops.map((s) => s.id));
  return SAMPLE_PRODUCTS.filter((p) =>
    p.id.startsWith((index - 1).toString(16)) && p.status === "published" && ids.has(p.shop_id)
  );
}

export const sitemapIds = Array.from({ length: 17 }, (_, id) => id);

function lowerBound(prefix: number) {
  return prefix.toString(16) + "0000000-0000-0000-0000-000000000000";
}

// 匿名 RLS 同時排除所屬店家未上架的商品。
export async function publishedEntries(index: number): Promise<SitemapEntry[]> {
  const client = createAnonClient();
  if (!client) return sampleRows(index)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((row) => ({ slug: row.slug, updated_at: row.created_at }));

  const rows: SitemapEntry[] = [];
  let cursor: string | undefined;
  const limit = 1000;
  while (true) {
    let query = client.from(index === 0 ? "shops" : "products")
      .select("id, slug, updated_at")
      .eq("status", "published");
    if (index > 0) {
      query = query.gte("id", lowerBound(index - 1));
      if (index < 16) query = query.lt("id", lowerBound(index));
    }
    if (cursor) query = query.gt("id", cursor);
    const { data, error } = await query.order("id", { ascending: true }).limit(limit);
    if (error) throw error;
    rows.push(...data);
    if (data.length < limit) return rows;
    cursor = data[data.length - 1].id;
  }
}
