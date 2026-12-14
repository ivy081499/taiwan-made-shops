"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getSessionUser } from "@/lib/auth/server";
import { COPY_REVIEW } from "@/lib/copy-review";
import { needsOnboarding } from "@/lib/data/me";
import { getProductsByShop } from "@/lib/data/products";
import { hasAnyReview } from "@/lib/data/reviews";
import { getShopBySlug } from "@/lib/data/shops";
import { ipFromHeaders } from "@/lib/ratelimit";
import { verifyTurnstile } from "@/lib/turnstile";
import { fieldErrors } from "@/lib/validation/account";
import { reviewFormToObject, reviewSchema } from "@/lib/validation/review";

// 寫評論與編輯（M8）：送出一律 submit_review()、編輯一律 edit_review()，證據規則、冷卻期、每日上限都由資料庫擋。
// 照片影片（R2）還沒開放，所以目前一律傳空清單。

export type ReviewState = { ok?: boolean; message?: string; errors?: Record<string, string>; slug?: string; edited?: boolean };

const E = COPY_REVIEW.errors;

function translate(message: string): string {
  if (message.includes("new_account_cooldown")) return E.cooldown;
  if (message.includes("rate_limited")) return E.rateLimited;
  if (message.includes("evidence_required")) return E.evidenceRequired;
  if (message.includes("shop_not_found")) return E.shopNotFound;
  if (message.includes("product_not_found")) return E.productNotFound;
  if (message.includes("target_not_found")) return E.notFound;
  if (message.includes("forbidden") || message.includes("row-level security")) return E.forbidden;
  return E.saveFailed;
}

export async function saveReview(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const parsed = reviewSchema.safeParse(reviewFormToObject(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const session = await getSessionUser();
  if (!session) return { message: E.notSignedIn };
  const { supabase, user } = session;
  if (await needsOnboarding(supabase, user.id)) return { message: E.needsOnboarding };

  const shop = await getShopBySlug(v.shopSlug);
  if (!shop) return { message: E.shopNotFound };
  if (v.productId && !(await getProductsByShop(shop.id)).some((p) => p.id === v.productId)) return { message: E.productNotFound };

  // 第一次發文要過 Turnstile（spec/07-security.md）
  if (!v.reviewId && !(await hasAnyReview(supabase, user.id))) {
    const ip = ipFromHeaders(await headers());
    if (!(await verifyTurnstile(String(formData.get("cf-turnstile-response") ?? ""), ip))) return { message: E.turnstile };
  }

  const args = {
    p_quality: v.quality,
    p_reported_origin: v.reportedOrigin,
    p_body: v.body,
    p_purchase_note: v.purchaseNote,
    p_conflict: v.conflict,
    p_evidence_paths: [],
    p_product_paths: [],
    p_video_seconds: null,
    p_product_id: v.productId || null,
  };
  const { error } = v.reviewId
    ? await supabase.rpc("edit_review", { p_review_id: v.reviewId, ...args })
    : await supabase.rpc("submit_review", { p_shop_id: shop.id, ...args });
  if (error) {
    // 同一帳號同一家店已經評過（一帳號一店一評）：請他改用編輯
    if (error.code === "23505") return { message: E.saveFailed };
    return { message: translate(`${error.message} ${error.details ?? ""}`) };
  }

  revalidatePath(`/shops/${shop.slug}`);
  revalidatePath("/products", "layout");
  revalidatePath("/me");
  return { ok: true, slug: shop.slug, edited: Boolean(v.reviewId) };
}
