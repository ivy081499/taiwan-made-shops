import { z } from "zod";

// 免登入評論（12/15，spec/02-pages.md 流程 B、docs/sql/0005_open_reviews.sql 的 community_reviews）

export const REPORTED_ORIGINS = {
  made_in_taiwan: "台灣製造",
  processed_in_taiwan: "台灣加工",
  taiwan_brand: "台灣品牌、國外製造",
  not_taiwan: "非台灣製造",
  unsure: "不確定",
} as const;
export type ReportedOrigin = keyof typeof REPORTED_ORIGINS;

export const MAX_MEDIA_FILES = 3;
export const MAX_MEDIA_BYTES = 4 * 1024 * 1024; // 合計；Vercel 一次請求約 4.5MB 上限

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const communityReviewSchema = z.object({
  shopName: z
    .string()
    .trim()
    .min(1, "請填店名")
    .max(80, "店名最多 80 字"),
  shopSlug: z.string().regex(SLUG).max(100).optional().catch(undefined),
  category: z.string().regex(SLUG, "請選商品種類").max(60),
  reportedOrigin: z.enum(Object.keys(REPORTED_ORIGINS) as [ReportedOrigin, ...ReportedOrigin[]], {
    error: "請選台灣製造等級",
  }),
  body: z.string().trim().min(10, "評論至少 10 個字").max(2000, "評論最多 2000 字"),
});
export type CommunityReviewInput = z.infer<typeof communityReviewSchema>;

export function communityReviewFormToObject(fd: FormData) {
  const s = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" ? v : "";
  };
  return {
    shopName: s("shopName"),
    shopSlug: s("shopSlug") || undefined,
    category: s("category"),
    reportedOrigin: s("reportedOrigin"),
    body: s("body"),
  };
}

export type MediaType = { mime: string; ext: string; kind: "image" | "video" };

// 看檔頭判斷類型，不信副檔名與瀏覽器給的 type
export function sniffMedia(bytes: Uint8Array): MediaType | null {
  const at = (i: number, ...xs: number[]) => xs.every((x, j) => bytes[i + j] === x);
  if (at(0, 0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg", kind: "image" };
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png", ext: "png", kind: "image" };
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return { mime: "image/webp", ext: "webp", kind: "image" };
  if (at(0, 0x1a, 0x45, 0xdf, 0xa3)) return { mime: "video/webm", ext: "webm", kind: "video" };
  if (at(4, 0x66, 0x74, 0x79, 0x70)) {
    // ftyp：qt 開頭的是 MOV，其餘當 MP4
    return at(8, 0x71, 0x74) ? { mime: "video/quicktime", ext: "mov", kind: "video" } : { mime: "video/mp4", ext: "mp4", kind: "video" };
  }
  return null;
}

export function mediaKindFromPath(path: string): "image" | "video" {
  return /\.(mp4|webm|mov)$/i.test(path) ? "video" : "image";
}
