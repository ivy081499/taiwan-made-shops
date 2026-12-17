import "server-only";
import { unstable_cache } from "next/cache";
import { hasSupabase, SUPABASE_URL } from "@/lib/supabase/env";
import { createAnonClient } from "@/lib/supabase/server";
import { SAMPLE_CATEGORIES } from "@/lib/sample-data";
import type { Category } from "@/lib/types";

// 類別：兩層（大類／小類），依 sort 排序；沒有 Supabase 時用範例（與 SQL 同一份清單）
export async function getCategories(): Promise<Category[]> {
  const supabase = createAnonClient();
  if (!supabase) return SAMPLE_CATEGORIES;
  const { data, error } = await supabase
    .from("categories")
    .select("slug, name, parent_slug, sort")
    .eq("is_active", true)
    .order("sort");
  if (error) throw error;
  return data as Category[];
}

export function subCategories(all: Category[]) {
  return all.filter((c) => c.parent_slug !== null);
}

// 只供公開頁顯示，送出表單仍用 getCategories 即時驗證。
export const getDisplayCategories = hasSupabase
  ? unstable_cache(getCategories, ["display-categories", SUPABASE_URL], { revalidate: 300 })
  : getCategories;
