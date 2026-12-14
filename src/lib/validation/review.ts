import { z } from "zod";
import type { OriginLevel } from "@/lib/types";

// 評論表單（spec/02-pages.md 流程 B、milestones/M08-reviews.md）。長度照 docs/sql/0002 的 reviews check。

export const REPORTED_ORIGINS = {
  made_in_taiwan: "台灣製造",
  processed_in_taiwan: "台灣加工",
  taiwan_brand: "台灣品牌、國外製造",
  not_taiwan: "非台灣製造",
  unsure: "不確定",
} as const;
export type ReportedOrigin = keyof typeof REPORTED_ORIGINS;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const optional = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label}最多 ${max} 個字`)
    .transform((s) => (s === "" ? null : s));

export const reviewSchema = z.object({
  shopSlug: z.string().trim().min(1).max(120),
  reviewId: z.string().refine((s) => s === "" || UUID.test(s)),
  productId: z.string().refine((s) => s === "" || UUID.test(s), "商品選項不正確"),
  quality: z.coerce.number({ message: "請選星等" }).int().min(1, "請選星等").max(5, "請選星等"),
  reportedOrigin: z.enum(Object.keys(REPORTED_ORIGINS) as [ReportedOrigin, ...ReportedOrigin[]], { message: "請選你買到的是哪一類" }),
  body: z
    .string()
    .trim()
    .refine((s) => [...s].length >= 10, "請至少寫 10 字")
    .refine((s) => [...s].length <= 2000, "最多 2000 字"),
  purchaseNote: optional(200, "購買地點與時間"),
  conflict: optional(200, "利害關係"),
});
export type ReviewInput = z.infer<typeof reviewSchema>;

export function reviewFormToObject(form: FormData) {
  const one = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  return {
    shopSlug: one("shopSlug"),
    reviewId: one("reviewId"),
    productId: one("productId"),
    quality: one("quality") || undefined,
    reportedOrigin: one("reportedOrigin"),
    body: one("body"),
    purchaseNote: one("purchaseNote"),
    conflict: one("conflict"),
  };
}

// 和 SQL 的 check_review_evidence 一樣：回報非台灣製造，或回報的類別不在店家（或所評商品）標示的類別裡，要附證據
export function needsEvidence(reported: ReportedOrigin | "", claimed: readonly OriginLevel[]): boolean {
  if (!reported || reported === "unsure") return false;
  if (reported === "not_taiwan") return true;
  return !claimed.includes(reported);
}

// 好評區／負評區：由星等決定，界線是 site_settings.review_bad_max_stars
export const isBadReview = (quality: number, badMax: number) => quality <= badMax;
