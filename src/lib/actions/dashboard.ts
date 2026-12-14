"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/server";
import { COUNTIES, LINK_KINDS, ORIGIN_LEVELS, type LinkKind, type OriginLevel } from "@/lib/types";
import { fieldErrors } from "@/lib/validation/account";
import { googleMapsUrlOk, linkHostOk } from "@/lib/validation/links";

// 店家後台（M11，spec/05-auth-admin.md「店家後台」）。每個 action 先確認是這家店的認證經營者（is_shop_owner），
// 寫入用本人身分，RLS 與 trigger 擋掉不能改的欄位（產地可信度、確認狀態、政府欄位、商品狀態）。

export type DashState = { ok?: boolean; message?: string; errors?: Record<string, string> };

const FAILED: DashState = { message: "沒有存成功，請重新整理後再試" };
const FORBIDDEN: DashState = { message: "你不是這家店的認證經營者" };
const uuid = z.string().uuid();
const get = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `最多 ${max} 個字`)
    .transform((s) => (s === "" ? null : s));
const optHttps = optText(500).refine((s) => s === null || /^https:\/\/[^\s]+$/.test(s), "要是 https:// 開頭的網址");

async function owner(shopId: string) {
  const session = await getSessionUser();
  if (!session || !uuid.safeParse(shopId).success) return null;
  const { data } = await session.supabase.rpc("is_shop_owner", { p_shop_id: shopId });
  if (data !== true) return null;
  const { data: shop } = await session.supabase.from("shops").select("slug").eq("id", shopId).maybeSingle();
  return { ...session, slug: (shop as { slug: string } | null)?.slug ?? "" };
}

function refresh(slug: string, shopId: string) {
  revalidatePath(`/dashboard/${shopId}`);
  if (slug) revalidatePath(`/shops/${slug}`);
  revalidatePath("/products", "layout");
}

const shopSchema = z.object({
  name: z.string().trim().min(1, "請填店名").max(80, "店名最多 80 個字"),
  description: optText(1000),
  county: z.union([z.enum(COUNTIES), z.literal("")]).transform((s) => (s === "" ? null : s)),
  address: optText(200),
  google_maps_url: optText(500).refine((s) => s === null || googleMapsUrlOk(s), "請貼 Google 地圖的分享連結"),
  company_name: optText(100),
  origin_note: optText(500),
  evidence_url: optHttps,
});

export async function updateMyShop(_prev: DashState, fd: FormData): Promise<DashState> {
  const parsed = shopSchema.safeParse(Object.fromEntries(Object.keys(shopSchema.shape).map((k) => [k, get(fd, k)])));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const shopId = get(fd, "shopId");
  const o = await owner(shopId);
  if (!o) return FORBIDDEN;
  const { error } = await o.supabase.from("shops").update(parsed.data).eq("id", shopId);
  if (error) return FAILED;
  refresh(o.slug, shopId);
  return { ok: true };
}

// 連結：店家填的算正式（source owner），可以刪掉路人提供的
export async function addMyLink(_prev: DashState, fd: FormData): Promise<DashState> {
  const kind = get(fd, "kind") as LinkKind;
  const url = get(fd, "url").trim();
  if (!(kind in LINK_KINDS)) return { errors: { kind: "請選類型" } };
  if (!linkHostOk(kind, url)) return { errors: { url: `要是 https:// 開頭、而且是${LINK_KINDS[kind]}的官方網址` } };
  const shopId = get(fd, "shopId");
  const o = await owner(shopId);
  if (!o) return FORBIDDEN;
  const { error } = await o.supabase.from("shop_links").insert({ shop_id: shopId, kind, url, source: "owner", created_by: o.user.id });
  if (error) return error.message.includes("rate_limited") ? { message: "連結太多了，請先刪掉一些" } : FAILED;
  refresh(o.slug, shopId);
  return { ok: true };
}

export async function deleteMyLink(_prev: DashState, fd: FormData): Promise<DashState> {
  const shopId = get(fd, "shopId");
  const linkId = get(fd, "linkId");
  const o = await owner(shopId);
  if (!o || !uuid.safeParse(linkId).success) return FORBIDDEN;
  const { error } = await o.supabase.from("shop_links").delete().eq("id", linkId).eq("shop_id", shopId);
  if (error) return FAILED;
  refresh(o.slug, shopId);
  return { ok: true };
}

// 商品：新增就上架；狀態、可信度由管理員管
const productSchema = z.object({
  name: z.string().trim().min(1, "請填商品名稱").max(100, "最多 100 個字"),
  category: z.string().regex(/^[a-z0-9-]+$/, "請選類別"),
  origin_level: z.enum(Object.keys(ORIGIN_LEVELS) as [OriginLevel, ...OriginLevel[]], { message: "請選產地等級" }),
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
});

export async function saveMyProduct(_prev: DashState, fd: FormData): Promise<DashState> {
  const parsed = productSchema.safeParse(Object.fromEntries(Object.keys(productSchema.shape).map((k) => [k, get(fd, k)])));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const shopId = get(fd, "shopId");
  const productId = get(fd, "productId");
  const o = await owner(shopId);
  if (!o) return FORBIDDEN;
  const { error } = productId
    ? await o.supabase.from("products").update(parsed.data).eq("id", productId).eq("shop_id", shopId)
    : await o.supabase.from("products").insert({
        ...parsed.data,
        shop_id: shopId,
        slug: `p-${randomBytes(6).toString("hex")}`,
        created_by: o.user.id,
        status: "published",
        origin_verification: "self_declared",
        data_sources: ["shop_owner"],
      });
  if (error) return error.message.includes("bad_category") ? { errors: { category: "這個類別已停用" } } : FAILED;
  refresh(o.slug, shopId);
  return { ok: true };
}

export async function deleteMyProduct(_prev: DashState, fd: FormData): Promise<DashState> {
  const shopId = get(fd, "shopId");
  const productId = get(fd, "productId");
  const o = await owner(shopId);
  if (!o || !uuid.safeParse(productId).success) return FORBIDDEN;
  const { error } = await o.supabase.from("products").delete().eq("id", productId).eq("shop_id", shopId);
  if (error) return FAILED;
  refresh(o.slug, shopId);
  return { ok: true };
}

// 回覆評論：每則一次，可以修改
export async function saveReply(_prev: DashState, fd: FormData): Promise<DashState> {
  const body = get(fd, "body").trim();
  if ([...body].length < 1 || [...body].length > 1000) return { errors: { body: "回覆 1 到 1000 字" } };
  const shopId = get(fd, "shopId");
  const reviewId = get(fd, "reviewId");
  const replyId = get(fd, "replyId");
  const o = await owner(shopId);
  if (!o || !uuid.safeParse(reviewId).success) return FORBIDDEN;
  const { error } = replyId
    ? await o.supabase.from("shop_replies").update({ body }).eq("id", replyId)
    : await o.supabase.from("shop_replies").insert({ review_id: reviewId, shop_id: shopId, author_id: o.user.id, body });
  if (error) return error.code === "23505" ? { message: "這則評論已經回覆過了，請重新整理後修改" } : FAILED;
  refresh(o.slug, shopId);
  return { ok: true };
}
