import { z } from "zod";

// 檢舉表單（spec/02-pages.md「檢舉與更正」、spec/05-auth-admin.md「檢舉與下架流程」）。
// 理由與字數照 docs/sql/0002 的 reports check；前端與 server action 共用。

export const REPORT_REASONS = {
  false_origin: "產地資訊不實",
  defamation: "毀謗或侮辱",
  personal_data: "公開個資",
  fake_review: "假評論或洗評",
  spam: "垃圾訊息",
  copyright: "侵害著作權",
  other: "其他",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

export const REPORT_STATUSES = {
  open: "未處理",
  hidden_pending: "先隱藏調查中",
  awaiting_evidence: "等補證據",
  removed: "已下架",
  kept: "保留",
  rejected: "不成立",
} as const;
export type ReportStatus = keyof typeof REPORT_STATUSES;

export const REPORT_DUE_WORKDAYS = 7;
export const MAX_EVIDENCE_FILES = 3;
// Vercel 函式請求上限約 4.5MB，所以一次送出的證據檔合計 4MB
export const MAX_EVIDENCE_BYTES = 4 * 1024 * 1024;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const reportSchema = z
  .object({
    targetType: z.enum(["shop", "review"]),
    shopSlug: z.string().trim().max(120),
    productSlug: z.string().trim().max(120),
    reviewId: z.string().trim(),
    reason: z.enum(Object.keys(REPORT_REASONS) as [ReportReason, ...ReportReason[]], { message: "請選檢舉理由" }),
    details: z
      .string()
      .trim()
      .refine((s) => [...s].length >= 10, "請至少寫 10 字")
      .refine((s) => [...s].length <= 2000, "最多 2000 字"),
    reporterName: z.string().trim().max(60, "姓名最多 60 個字"),
    reporterEmail: z.string().trim().max(200),
    isShopOwner: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.targetType === "shop" && !v.shopSlug) ctx.addIssue({ code: "custom", path: ["shopSlug"], message: "缺少檢舉對象" });
    if (v.targetType === "review" && !UUID.test(v.reviewId))
      ctx.addIssue({ code: "custom", path: ["reviewId"], message: "缺少檢舉對象" });
  });

export type ReportInput = z.infer<typeof reportSchema>;

// 沒登入的人一定要留 Email（和 reports 的 check 一樣）
export const reporterEmailSchema = z
  .string()
  .trim()
  .min(1, "請填聯絡 Email")
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Email 格式不正確");

export function reportFormToObject(form: FormData) {
  const one = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  return {
    targetType: one("targetType"),
    shopSlug: one("shopSlug"),
    productSlug: one("productSlug"),
    reviewId: one("reviewId"),
    reason: one("reason"),
    details: one("details"),
    reporterName: one("reporterName"),
    reporterEmail: one("reporterEmail"),
    isShopOwner: one("isShopOwner") === "on",
  };
}

// 到期日：往後 n 個工作天，只跳過週六日（國定假日待定，spec/10-pending.md）。用台灣時間判斷星期幾。
const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
export function addWorkdays(from: Date, n = REPORT_DUE_WORKDAYS): Date {
  const d = new Date(from.getTime() + TAIPEI_OFFSET_MS);
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) left--;
  }
  return new Date(d.getTime() - TAIPEI_OFFSET_MS);
}

// 證據檔：用檔頭判斷真正的類型，不信副檔名與瀏覽器給的類型（和 report-evidence 桶的白名單一樣）
export type EvidenceType = { mime: "image/jpeg" | "image/png" | "image/webp" | "application/pdf"; ext: string };
export function sniffEvidence(bytes: Uint8Array): EvidenceType | null {
  const at = (i: number, ...xs: number[]) => xs.every((x, j) => bytes[i + j] === x);
  if (at(0, 0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg" };
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png", ext: "png" };
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return { mime: "image/webp", ext: "webp" };
  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return { mime: "application/pdf", ext: "pdf" };
  return null;
}
