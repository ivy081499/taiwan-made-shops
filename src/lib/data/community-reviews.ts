import "server-only";
import { SAMPLE_COMMUNITY_REVIEWS, SAMPLE_SHOPS } from "@/lib/sample-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAnonClient } from "@/lib/supabase/server";
import type { CommunityReview, OriginLevel } from "@/lib/types";

// 免登入評論的讀取（0005 的 community_reviews）。公開頁用匿名 client（RLS 只放行 published）；
// 照片影片在私人桶 review-media，用 service role 簽 1 小時有效的網址。

export const REVIEW_MEDIA_BUCKET = "review-media";
const COLS = "id, shop_id, shop_name, category, reported_origin, body, media_paths, created_at";
const MAX_SHOWN = 100;
const SIGN_SECONDS = 3600;
export const COMMUNITY_SEARCH_LIMIT = 12;

export type ShownReview = CommunityReview & { media: { url: string; kind: "image" | "video" }[]; reply: string | null };
export type ShopReviewStats = { total: number; originConfirmedPct: number | null };

async function signMedia(rows: CommunityReview[]): Promise<Map<string, string>> {
  const paths = rows.flatMap((r) => r.media_paths);
  if (!paths.length) return new Map();
  try {
    const { data } = await createAdminClient().storage.from(REVIEW_MEDIA_BUCKET).createSignedUrls(paths, SIGN_SECONDS);
    return new Map((data ?? []).flatMap((d) => (d.signedUrl && d.path ? [[d.path, d.signedUrl] as [string, string]] : [])));
  } catch {
    return new Map();
  }
}

// 檢舉評論完成後要回到該店：只認已上架評論掛的店，找不到回 null（只給回首頁）
export async function getReviewShopId(reviewId: string): Promise<string | null> {
  const sb = createAnonClient();
  if (!sb) return SAMPLE_COMMUNITY_REVIEWS.find((r) => r.id === reviewId)?.shop_id ?? null;
  const { data } = await sb.from("community_reviews").select("shop_id").eq("id", reviewId).eq("status", "published").maybeSingle();
  return (data as { shop_id: string | null } | null)?.shop_id ?? null;
}

export async function getShopCommunityReviews(shopId: string): Promise<ShownReview[]> {
  const sb = createAnonClient();
  if (!sb) {
    return SAMPLE_COMMUNITY_REVIEWS.filter((r) => r.shop_id === shopId).map((r) => ({ ...r, media: [], reply: null }));
  }
  const { data, error } = await sb
    .from("community_reviews")
    .select(COLS)
    .eq("shop_id", shopId)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(MAX_SHOWN);
  if (error) throw error;
  const rows = (data ?? []) as CommunityReview[];
  if (!rows.length) return [];
  const [urls, replies] = await Promise.all([
    signMedia(rows),
    sb.from("shop_replies").select("review_id, body").in("review_id", rows.map((r) => r.id)).eq("status", "published"),
  ]);
  const replyBy = new Map(((replies.data ?? []) as { review_id: string; body: string }[]).map((r) => [r.review_id, r.body]));
  return rows.map((r) => ({
    ...r,
    media: r.media_paths
      .map((p) => ({ url: urls.get(p) ?? "", kind: /\.(mp4|webm|mov)$/i.test(p) ? ("video" as const) : ("image" as const) }))
      .filter((m) => m.url),
    reply: replyBy.get(r.id) ?? null,
  }));
}

export function sampleStats(shopId: string): ShopReviewStats {
  const shop = SAMPLE_SHOPS.find((s) => s.id === shopId);
  const rows = SAMPLE_COMMUNITY_REVIEWS.filter((r) => r.shop_id === shopId);
  const known = rows.filter((r) => r.reported_origin !== "unsure");
  const yes = known.filter((r) => shop?.origin_levels.includes(r.reported_origin as OriginLevel)).length;
  return { total: rows.length, originConfirmedPct: known.length ? Math.round((100 * yes) / known.length) : null };
}

export async function getShopReviewStats(shopId: string): Promise<ShopReviewStats> {
  const sb = createAnonClient();
  if (!sb) return sampleStats(shopId);
  const { data } = await sb.from("shop_review_stats").select("review_count, origin_confirmed_pct").eq("shop_id", shopId).maybeSingle();
  const r = data as { review_count: number; origin_confirmed_pct: number | null } | null;
  return {
    total: Number(r?.review_count ?? 0),
    originConfirmedPct: r?.origin_confirmed_pct == null ? null : Number(r.origin_confirmed_pct),
  };
}

export type CommunitySearch = { q?: string; categories?: string[]; origins?: OriginLevel[] };
export type CommunityHit = Omit<CommunityReview, "media_paths"> & { shopSlug: string | null };

export function filterSampleReviews(f: CommunitySearch): CommunityReview[] {
  const q = f.q?.toLowerCase();
  return SAMPLE_COMMUNITY_REVIEWS.filter(
    (r) =>
      (!q || `${r.shop_name} ${r.body}`.toLowerCase().includes(q)) &&
      (!f.categories?.length || f.categories.includes(r.category)) &&
      (!f.origins?.length || (f.origins as string[]).includes(r.reported_origin)),
  ).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// 搜尋頁「使用者留下的評論」：最新 12 則與總數；有對到店家就帶 slug 讓卡片連過去
export async function searchCommunityReviews(f: CommunitySearch): Promise<{ hits: CommunityHit[]; total: number }> {
  const sb = createAnonClient();
  let rows: (Omit<CommunityReview, "media_paths"> & { total_count?: number })[];
  let total: number;
  if (!sb) {
    const all = filterSampleReviews(f);
    rows = all.slice(0, COMMUNITY_SEARCH_LIMIT);
    total = all.length;
  } else {
    const { data, error } = await sb.rpc("search_community_reviews", {
      p_q: f.q || null,
      p_cats: f.categories?.length ? f.categories : null,
      p_origins: f.origins?.length ? f.origins : null,
      p_limit: COMMUNITY_SEARCH_LIMIT,
      p_offset: 0,
    });
    if (error) throw error;
    rows = (data ?? []) as typeof rows;
    total = rows.length ? Number(rows[0].total_count) : 0;
  }
  const ids = [...new Set(rows.map((r) => r.shop_id).filter((x): x is string => Boolean(x)))];
  let slugs = new Map<string, string>();
  if (ids.length) {
    if (!sb) slugs = new Map(SAMPLE_SHOPS.filter((s) => ids.includes(s.id)).map((s) => [s.id, s.slug]));
    else {
      const { data } = await sb.from("shops").select("id, slug").in("id", ids).eq("status", "published");
      slugs = new Map(((data ?? []) as { id: string; slug: string }[]).map((s) => [s.id, s.slug]));
    }
  }
  return {
    hits: rows.map((row) => {
      const { total_count, ...r } = row;
      void total_count;
      return { ...r, shopSlug: r.shop_id ? (slugs.get(r.shop_id) ?? null) : null };
    }),
    total,
  };
}

// 店家卡片的評論數：一次讀多家
export async function getReviewCounts(shopIds: string[]): Promise<Map<string, number>> {
  const ids = [...new Set(shopIds)].slice(0, 100);
  if (!ids.length) return new Map();
  const sb = createAnonClient();
  if (!sb) return new Map(ids.map((id) => [id, SAMPLE_COMMUNITY_REVIEWS.filter((r) => r.shop_id === id).length]));
  const { data } = await sb.from("shop_review_stats").select("shop_id, review_count").in("shop_id", ids);
  return new Map(((data ?? []) as { shop_id: string; review_count: number }[]).map((r) => [r.shop_id, Number(r.review_count)]));
}
