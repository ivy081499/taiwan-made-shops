import "server-only";
import { createAnonClient } from "@/lib/supabase/server";
import { SAMPLE_SHOPS } from "@/lib/sample-data";
import type { Shop } from "@/lib/types";

// TODO(主線補介面)：src/lib/data/shops.ts 還沒有「用 id 讀上架店家」的函式（商品卡片的店名、商品頁的所屬店家要用）。
// 先在這裡用最小替代做法；主線補上 getShopsByIds 後刪掉這個檔，改呼叫資料層。

export type ShopSummary = Pick<Shop, "id" | "slug" | "name" | "origin_levels" | "origin_verification" | "county" | "is_online_only">;

const COLUMNS = "id, slug, name, origin_levels, origin_verification, county, is_online_only";

export async function getPublishedShopsByIds(ids: string[]): Promise<Map<string, ShopSummary>> {
  const unique = [...new Set(ids)].slice(0, 100);
  if (!unique.length) return new Map();
  const supabase = createAnonClient();
  let rows: ShopSummary[];
  if (!supabase) {
    rows = SAMPLE_SHOPS.filter((s) => s.status === "published" && unique.includes(s.id));
  } else {
    const { data, error } = await supabase.from("shops").select(COLUMNS).in("id", unique).eq("status", "published");
    if (error) throw error;
    rows = (data ?? []) as unknown as ShopSummary[];
  }
  return new Map(rows.map((s) => [s.id, s]));
}
