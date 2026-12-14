"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminOrNull } from "@/lib/auth/admin";
import { getSessionUser } from "@/lib/auth/server";
import { getShopBySlug } from "@/lib/data/shops";
import { fieldErrors } from "@/lib/validation/account";
import { sniffEvidence } from "@/lib/validation/report";
import type { DashState } from "./dashboard";

// 原料與製造來源（M13）：認證店家標示「原料來自／製造商」；站上的供應店家在自己後台確認，系統外供應商由管理員確認。
// 對方確認前不公開（資料庫 RLS）。

const get = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};
const uuid = z.string().uuid();
const FAILED: DashState = { message: "沒有存成功，請重新整理後再試" };
const FORBIDDEN: DashState = { message: "沒有權限" };
const MAX_BYTES = 4 * 1024 * 1024;

const schema = z
  .object({
    kind: z.enum(["material", "product"]),
    productLabel: z.string().trim().max(80, "最多 80 個字").transform((s) => (s === "" ? null : s)),
    material: z.string().trim().min(1, "請填原料或商品名稱").max(80, "最多 80 個字"),
    supplierType: z.enum(["site", "outside"]),
    supplierRef: z.string().trim().max(300),
    supplierName: z.string().trim().max(100),
    supplierTaxId: z.string().trim().refine((s) => s === "" || /^[0-9]{8}$/.test(s), "統一編號是 8 碼數字"),
    supplierCertNo: z.string().trim().max(40, "最多 40 個字"),
  })
  .superRefine((v, ctx) => {
    if (v.supplierType === "site" && !v.supplierRef) ctx.addIssue({ code: "custom", path: ["supplierRef"], message: "請貼上製造商在本站的店家頁網址" });
    if (v.supplierType === "outside" && !v.supplierName) ctx.addIssue({ code: "custom", path: ["supplierName"], message: "請填供應商名稱" });
  });

// 「https://…/shops/abc」或「abc」都收
function slugFromRef(ref: string): string {
  const m = /\/shops\/([a-z0-9-]+)/.exec(ref);
  return (m ? m[1] : ref).toLowerCase();
}

export async function addMaterialSource(_prev: DashState, fd: FormData): Promise<DashState> {
  const parsed = schema.safeParse(Object.fromEntries(Object.keys(schema.shape).map((k) => [k, get(fd, k)])));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const shopId = get(fd, "shopId");
  const session = await getSessionUser();
  if (!session || !uuid.safeParse(shopId).success) return FORBIDDEN;
  const { data: own } = await session.supabase.rpc("is_shop_owner", { p_shop_id: shopId });
  if (own !== true) return FORBIDDEN;

  let supplierShopId: string | null = null;
  if (v.supplierType === "site") {
    const supplier = await getShopBySlug(slugFromRef(v.supplierRef));
    if (!supplier) return { errors: { supplierRef: "找不到這家店，請確認網址" } };
    if (supplier.id === shopId) return { errors: { supplierRef: "不能選自己的店" } };
    supplierShopId = supplier.id;
  }

  let evidencePath: string | null = null;
  const file = fd.get("evidence");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return { errors: { evidence: "證明檔要在 4MB 以內" } };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const t = sniffEvidence(bytes);
    if (!t) return { errors: { evidence: "只收 JPG、PNG、WebP 照片或 PDF" } };
    evidencePath = `${session.user.id}/${randomUUID()}.${t.ext}`;
    const { error } = await session.supabase.storage.from("material-evidence").upload(evidencePath, bytes, { contentType: t.mime });
    if (error) return FAILED;
  }

  const { error } = await session.supabase.from("material_sources").insert({
    shop_id: shopId,
    kind: v.kind,
    product_label: v.productLabel,
    material: v.material,
    supplier_shop_id: supplierShopId,
    supplier_name: v.supplierType === "outside" ? v.supplierName : null,
    supplier_tax_id: v.supplierType === "outside" && v.supplierTaxId ? v.supplierTaxId : null,
    supplier_mit_cert_no: v.supplierType === "outside" && v.supplierCertNo ? v.supplierCertNo : null,
    evidence_path: evidencePath,
    created_by: session.user.id,
  });
  if (error) {
    if (evidencePath) await session.supabase.storage.from("material-evidence").remove([evidencePath]);
    if (error.code === "23505") return { message: "這筆來源已經加過了" };
    if (error.message.includes("too_many_material_sources")) return { message: "一家店最多 50 筆來源" };
    return FAILED;
  }
  revalidatePath(`/dashboard/${shopId}`);
  return { ok: true };
}

export async function deleteMaterialSource(_prev: DashState, fd: FormData): Promise<DashState> {
  const id = get(fd, "id");
  const shopId = get(fd, "shopId");
  const session = await getSessionUser();
  if (!session || !uuid.safeParse(id).success) return FORBIDDEN;
  const { error } = await session.supabase.from("material_sources").delete().eq("id", id).eq("shop_id", shopId);
  if (error) return FAILED;
  revalidatePath(`/dashboard/${shopId}`);
  revalidatePath("/shops", "layout");
  return { ok: true };
}

// 供應店家（或管理員）確認或退回；退回要寫原因
export async function respondMaterialSource(_prev: DashState, fd: FormData): Promise<DashState> {
  const id = get(fd, "id");
  const accept = get(fd, "decision") === "accept";
  const note = get(fd, "note").trim().slice(0, 300);
  if (!uuid.safeParse(id).success) return FORBIDDEN;
  if (!accept && !note) return { errors: { note: "退回請寫原因" } };
  const admin = get(fd, "asAdmin") === "1" ? await adminOrNull() : null;
  const session = admin ? null : await getSessionUser();
  const sb = admin?.supabase ?? session?.supabase;
  if (!sb) return FORBIDDEN;
  const { error } = await sb.rpc("respond_material_source", { p_id: id, p_accept: accept, p_note: note || null });
  if (error) return error.message.includes("forbidden") ? FORBIDDEN : FAILED;
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin/materials");
  revalidatePath("/shops", "layout");
  return { ok: true };
}
