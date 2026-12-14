"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "@/lib/auth/admin";
import { REVIEW_MEDIA_BUCKET } from "@/lib/data/community-reviews";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReporterEmail } from "@/lib/data/admin";
import { COUNTIES } from "@/lib/types";
import { fieldErrors } from "@/lib/validation/account";
import { googleMapsUrlOk } from "@/lib/validation/links";
import { REPORT_STATUSES, type ReportStatus } from "@/lib/validation/report";

// 管理後台的寫入（M10）。每個 action 開頭重新確認是管理員；改狀態一律呼叫資料庫的 moderate()／resolve_report()，
// 處理紀錄由資料庫在同一個交易寫入。每一步都要填說明（spec/05-auth-admin.md「檢舉與下架流程」）。

export type AdminState = { ok?: boolean; message?: string; errors?: Record<string, string>; email?: string };

const FORBIDDEN: AdminState = { message: "沒有權限" };
const FAILED: AdminState = { message: "沒有存成功，請重新整理後再試" };

const MODERATE_ACTIONS = [
  "hide_shop",
  "unhide_shop",
  "reject_shop",
  "confirm_shop",
  "unconfirm_shop",
  "hide_product",
  "unhide_product",
  "hide_review",
  "unhide_review",
  "remove_review",
  "confirm_link",
  "remove_link",
  "ban_user",
  "unban_user",
] as const;

const uuid = z.string().uuid();
const note = z.string().trim().min(1, "請填說明").max(500, "說明最多 500 字");
const blank = (s: unknown) => (s === "" || s === null ? undefined : s);

const moderateSchema = z.object({
  action: z.enum(MODERATE_ACTIONS),
  targetId: uuid,
  note,
  reportId: z.preprocess(blank, uuid.optional()),
  reportStatus: z.preprocess(blank, z.enum(Object.keys(REPORT_STATUSES) as [ReportStatus, ...ReportStatus[]]).optional()),
});

const get = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};

async function removeReviewMedia(reviewId: string) {
  const sb = createAdminClient();
  const { data } = await sb.from("community_reviews").select("media_paths").eq("id", reviewId).maybeSingle();
  const paths = (data as { media_paths: string[] } | null)?.media_paths ?? [];
  if (!paths.length) return;
  await sb.storage.from(REVIEW_MEDIA_BUCKET).remove(paths);
  await sb.from("community_reviews").update({ media_paths: [] }).eq("id", reviewId);
}

function refresh() {
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
}

// 一個按鈕＝一個 moderate()；從檢舉進來的再用 resolve_report() 改檢舉狀態
export async function moderateAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const parsed = moderateSchema.safeParse({
    action: get(fd, "action"),
    targetId: get(fd, "targetId"),
    note: get(fd, "note"),
    reportId: get(fd, "reportId"),
    reportStatus: get(fd, "reportStatus"),
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const admin = await adminOrNull();
  if (!admin) return FORBIDDEN;

  const { error } = await admin.supabase.rpc("moderate", {
    p_action: v.action,
    p_target_id: v.targetId,
    p_note: v.note,
    p_report_id: v.reportId ?? null,
    p_due_at: null,
  });
  if (error) return error.message.includes("target_not_found") ? { message: "找不到這筆資料，可能已經處理過" } : FAILED;
  // 移除評論時一併刪照片影片（spec/05-auth-admin.md 狀態表）；隱藏則保留以便復原
  if (v.action === "remove_review") await removeReviewMedia(v.targetId);

  if (v.reportId && v.reportStatus) {
    const r = await admin.supabase.rpc("resolve_report", { p_report_id: v.reportId, p_status: v.reportStatus, p_note: v.note });
    if (r.error) return { message: "已處理對象，但檢舉狀態沒改成功，請再按一次" };
  }
  refresh();
  return { ok: true };
}

// 只改檢舉狀態、不動對象（駁回）
export async function resolveReportAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const parsed = z
    .object({ reportId: uuid, status: z.enum(["rejected", "kept", "removed"]), note })
    .safeParse({ reportId: get(fd, "reportId"), status: get(fd, "status"), note: get(fd, "note") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const admin = await adminOrNull();
  if (!admin) return FORBIDDEN;
  const { error } = await admin.supabase.rpc("resolve_report", {
    p_report_id: parsed.data.reportId,
    p_status: parsed.data.status,
    p_note: parsed.data.note,
  });
  if (error) return FAILED;
  refresh();
  return { ok: true };
}

// 顯示檢舉人 Email：先記處理紀錄再回傳
export async function revealReporterEmail(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const reportId = uuid.safeParse(get(fd, "reportId"));
  if (!reportId.success) return FAILED;
  const admin = await adminOrNull();
  if (!admin) return FORBIDDEN;
  const { error } = await admin.supabase.from("moderation_actions").insert({
    actor_id: admin.userId,
    action: "reveal_email",
    target_table: "reports",
    target_id: reportId.data,
    report_id: reportId.data,
    note: "顯示檢舉人聯絡信箱",
  });
  if (error) return FAILED;
  const email = await getReporterEmail(admin.supabase, reportId.data);
  return email ? { ok: true, email } : { message: "這筆檢舉沒有留 Email（登入會員檢舉）" };
}

// ---- 編輯資料：直接改表（RLS 只給管理員），再寫一筆 edit_shop／edit_product ----
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `最多 ${max} 個字`)
    .transform((s) => (s === "" ? null : s));
const optHttps = optText(500).refine((s) => s === null || /^https:\/\/[^\s]+$/.test(s), "要是 https:// 開頭的網址");

const shopEditSchema = z.object({
  id: uuid,
  name: z.string().trim().min(1, "請填店名").max(80, "店名最多 80 個字"),
  description: optText(1000),
  county: z.union([z.enum(COUNTIES), z.literal("")]).transform((s) => (s === "" ? null : s)),
  address: optText(200),
  google_maps_url: optText(500).refine((s) => s === null || googleMapsUrlOk(s), "請貼 Google 地圖的分享連結"),
  website: optHttps,
  company_name: optText(100),
  origin_note: optText(500),
  evidence_url: optHttps,
  note,
});

export async function editShopAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const keys = Object.keys(shopEditSchema.shape);
  const parsed = shopEditSchema.safeParse(Object.fromEntries(keys.map((k) => [k, get(fd, k)])));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const admin = await adminOrNull();
  if (!admin) return FORBIDDEN;
  const { id, note: why, ...fields } = parsed.data;
  const { error } = await admin.supabase.from("shops").update(fields).eq("id", id);
  if (error) return error.code === "23514" ? { message: "有欄位格式不符合資料庫規則" } : FAILED;
  await admin.supabase
    .from("moderation_actions")
    .insert({ actor_id: admin.userId, action: "edit_shop", target_table: "shops", target_id: id, note: why });
  refresh();
  return { ok: true };
}

const productEditSchema = z.object({
  id: uuid,
  name: z.string().trim().min(1, "請填商品名稱").max(100, "最多 100 個字"),
  brand: optText(60),
  model: optText(60),
  description: optText(1000),
  product_url: optHttps,
  price_twd: z
    .string()
    .trim()
    .transform((s) => (s === "" ? null : Number(s)))
    .refine((n) => n === null || (Number.isInteger(n) && n >= 0), "參考價要是 0 以上的整數"),
  origin_note: optText(500),
  note,
});

export async function editProductAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const keys = Object.keys(productEditSchema.shape);
  const parsed = productEditSchema.safeParse(Object.fromEntries(keys.map((k) => [k, get(fd, k)])));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const admin = await adminOrNull();
  if (!admin) return FORBIDDEN;
  const { id, note: why, ...fields } = parsed.data;
  const { error } = await admin.supabase.from("products").update(fields).eq("id", id);
  if (error) return FAILED;
  await admin.supabase
    .from("moderation_actions")
    .insert({ actor_id: admin.userId, action: "edit_product", target_table: "products", target_id: id, note: why });
  refresh();
  return { ok: true };
}

// ---- 類別：新增、改名、排序、停用 ----
const categorySchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "代號只能用小寫英文、數字和 -"),
  name: z.string().trim().min(1, "請填名稱").max(20, "名稱最多 20 個字"),
  sort: z.coerce.number().int().min(0).max(9999),
  is_active: z.boolean(),
});

export async function saveCategoryAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const isNew = get(fd, "mode") === "new";
  const parsed = categorySchema.safeParse({
    slug: get(fd, "slug"),
    name: get(fd, "name"),
    sort: get(fd, "sort") || "0",
    is_active: isNew || get(fd, "is_active") === "on",
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const admin = await adminOrNull();
  if (!admin) return FORBIDDEN;
  const v = parsed.data;
  const { error } = isNew
    ? await admin.supabase.from("categories").insert({ ...v, parent_slug: "daily-goods" })
    : await admin.supabase.from("categories").update({ name: v.name, sort: v.sort, is_active: v.is_active }).eq("slug", v.slug);
  if (error) return error.code === "23505" ? { message: "代號或名稱已經有了" } : FAILED;
  refresh();
  return { ok: true };
}

// ---- 認領（M11）：通過或退回用 review_claim()，撤銷用 revoke_claim()，都會寫處理紀錄 ----
export async function reviewClaimAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const parsed = z
    .object({ claimId: uuid, decision: z.enum(["approve", "reject"]), note })
    .safeParse({ claimId: get(fd, "claimId"), decision: get(fd, "decision"), note: get(fd, "note") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const admin = await adminOrNull();
  if (!admin) return FORBIDDEN;
  const { error } = await admin.supabase.rpc("review_claim", {
    p_claim_id: parsed.data.claimId,
    p_approve: parsed.data.decision === "approve",
    p_note: parsed.data.note,
  });
  if (error) return error.message.includes("target_not_found") ? { message: "這筆申請已經處理過" } : FAILED;
  refresh();
  return { ok: true };
}

export async function revokeClaimAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const parsed = z.object({ shopId: uuid, note }).safeParse({ shopId: get(fd, "shopId"), note: get(fd, "note") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const admin = await adminOrNull();
  if (!admin) return FORBIDDEN;
  const { error } = await admin.supabase.rpc("revoke_claim", { p_shop_id: parsed.data.shopId, p_note: parsed.data.note });
  if (error) return error.message.includes("target_not_found") ? { message: "這家店目前沒有被認領" } : FAILED;
  refresh();
  return { ok: true };
}
