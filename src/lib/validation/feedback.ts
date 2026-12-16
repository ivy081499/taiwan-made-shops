import { z } from "zod";

// 網站建議（12/16，spec/02-pages.md「網站建議 /feedback」、docs/sql/0007_site_feedback.sql）

export const FEEDBACK_BUCKET = "feedback-media";
export const FEEDBACK_MAX_FILES = 3;
export const FEEDBACK_MAX_VIDEOS = 1;
export const FEEDBACK_MAX_BYTES = 4 * 1024 * 1024; // 合計；Vercel 一次請求約 4.5MB 上限
export const FEEDBACK_IMAGE_MAX_SIDE = 1600;
export const FEEDBACK_PER_IP_HOUR = 3;
export const FEEDBACK_PER_DAY = 100;
export const FEEDBACK_ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime";

// 來源頁只收站內路徑（/ 開頭、不能是 // 開頭的外站），太長就不記
export function safePagePath(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const p = v.trim();
  if (!/^\/(?!\/)[^\s\\?#]{0,199}$/.test(p) || clean(p) !== p) return null;
  const path = new URL(p, "https://local.invalid").pathname;
  return path.startsWith("//") || path.length > 200 ? null : path;
}

// 去掉控制字元（保留換行與 Tab），避免奇怪字元混進後台
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");

export const feedbackSchema = z.object({
  body: z.string().transform(clean).pipe(z.string().trim().max(2000, "建議最多 2000 字")
    .refine((value) => Array.from(value).length >= 10, "建議至少 10 個字")),
  contactEmail: z
    .string()
    .trim()
    .max(254, "Email 太長")
    .refine((v) => v === "" || (clean(v) === v && /^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(v)), "Email 格式不對")
    .transform((v) => v || null),
  pagePath: z.unknown().transform(safePagePath),
});
export type FeedbackInput = z.infer<typeof feedbackSchema>;

export function feedbackFormToObject(fd: FormData) {
  const s = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" ? v : "";
  };
  return { body: s("body"), contactEmail: s("contactEmail"), pagePath: s("pagePath") };
}
