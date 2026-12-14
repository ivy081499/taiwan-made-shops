import "server-only";
import type { AuthClient } from "@/lib/auth/server";
import { createAnonClient } from "@/lib/supabase/server";
import type { ReportedOrigin } from "@/lib/validation/review";

// 評論讀取（M8）。公開頁面用匿名 client 讀已公開的評論（RLS 只放行 published），作者暱稱讀 public_profiles。

export type PublicReview = {
  id: string;
  quality_score: number;
  reported_origin: ReportedOrigin;
  body: string;
  purchase_note: string | null;
  conflict_of_interest: string | null;
  product_id: string | null;
  edited_at: string | null;
  created_at: string;
  author: string;
  productName: string | null;
  reply: string | null;
};

export type ReviewStats = {
  counts: Record<1 | 2 | 3 | 4 | 5, number>;
  total: number;
  avg: number | null;
  originConfirmedPct: number | null;
  badMax: number;
};

const EMPTY_STATS: ReviewStats = { counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, total: 0, avg: null, originConfirmedPct: null, badMax: 2 };
const COLS = "id, quality_score, reported_origin, body, purchase_note, conflict_of_interest, product_id, edited_at, created_at, user_id";
const MAX_SHOWN = 100;

async function withNames(rows: (Omit<PublicReview, "author" | "productName" | "reply"> & { user_id: string })[]): Promise<PublicReview[]> {
  const sb = createAnonClient();
  if (!sb || rows.length === 0) return [];
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const productIds = [...new Set(rows.map((r) => r.product_id).filter((x): x is string => Boolean(x)))];
  const [people, products, replies] = await Promise.all([
    sb.from("public_profiles").select("id, display_name").in("id", userIds),
    productIds.length ? sb.from("products").select("id, name").in("id", productIds) : Promise.resolve({ data: [] }),
    // 店家回覆是階段 3（0003）；資料表還沒建時讀不到就當沒有
    sb.from("shop_replies").select("review_id, body").in("review_id", rows.map((r) => r.id)).eq("status", "published"),
  ]);
  const replyBy = new Map(((replies.data ?? []) as { review_id: string; body: string }[]).map((r) => [r.review_id, r.body]));
  const names = new Map(((people.data ?? []) as { id: string; display_name: string }[]).map((p) => [p.id, p.display_name]));
  const pnames = new Map(((products.data ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
  return rows.map(({ user_id, ...r }) => ({
    ...r,
    author: names.get(user_id) ?? "已刪除的會員",
    productName: r.product_id ? (pnames.get(r.product_id) ?? null) : null,
    reply: replyBy.get(r.id) ?? null,
  }));
}

export async function getShopReviews(shopId: string): Promise<PublicReview[]> {
  const sb = createAnonClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("reviews")
    .select(COLS)
    .eq("shop_id", shopId)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(MAX_SHOWN);
  if (error) throw error;
  return withNames((data ?? []) as never);
}

export async function getProductReviews(productId: string): Promise<PublicReview[]> {
  const sb = createAnonClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("reviews")
    .select(COLS)
    .eq("product_id", productId)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(MAX_SHOWN);
  if (error) throw error;
  return withNames((data ?? []) as never);
}

type StatsRow = {
  star_5: number; star_4: number; star_3: number; star_2: number; star_1: number;
  bad_max_stars: number; avg_quality: number | null; origin_confirmed_pct: number | null;
};

export async function getShopStats(shopId: string): Promise<ReviewStats> {
  const sb = createAnonClient();
  if (!sb) return EMPTY_STATS;
  const { data } = await sb.from("shop_stats").select("*").eq("shop_id", shopId).maybeSingle();
  const r = data as StatsRow | null;
  if (!r) return EMPTY_STATS;
  const counts = { 1: Number(r.star_1), 2: Number(r.star_2), 3: Number(r.star_3), 4: Number(r.star_4), 5: Number(r.star_5) };
  return {
    counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
    avg: r.avg_quality === null ? null : Number(r.avg_quality),
    originConfirmedPct: r.origin_confirmed_pct === null ? null : Number(r.origin_confirmed_pct),
    badMax: Number(r.bad_max_stars),
  };
}

// 商品頁：星等分布由評論算（product_stats 沒有分星等）
export function statsFromReviews(reviews: PublicReview[], badMax: number): ReviewStats {
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as ReviewStats["counts"];
  for (const r of reviews) counts[r.quality_score as 1 | 2 | 3 | 4 | 5]++;
  const total = reviews.length;
  const avg = total ? Math.round((reviews.reduce((a, r) => a + r.quality_score, 0) / total) * 10) / 10 : null;
  return { counts, total, avg, originConfirmedPct: null, badMax };
}

export async function getBadMaxStars(): Promise<number> {
  const sb = createAnonClient();
  if (!sb) return 2;
  const { data } = await sb.rpc("review_bad_max_stars");
  return typeof data === "number" ? data : 2;
}

// 寫評論頁：這個人對這家店有沒有評論過（一帳號一店一評，有就變編輯）
export async function getMyReviewForShop(sb: AuthClient, userId: string, shopId: string) {
  const { data } = await sb
    .from("reviews")
    .select("id, product_id, quality_score, reported_origin, body, purchase_note, conflict_of_interest, status, evidence_due_at")
    .eq("shop_id", shopId)
    .eq("user_id", userId)
    .maybeSingle();
  return data as
    | {
        id: string;
        product_id: string | null;
        quality_score: number;
        reported_origin: ReportedOrigin;
        body: string;
        purchase_note: string | null;
        conflict_of_interest: string | null;
        status: string;
        evidence_due_at: string | null;
      }
    | null;
}

export async function hasAnyReview(sb: AuthClient, userId: string): Promise<boolean> {
  const { count } = await sb.from("reviews").select("id", { count: "exact", head: true }).eq("user_id", userId);
  return (count ?? 0) > 0;
}
