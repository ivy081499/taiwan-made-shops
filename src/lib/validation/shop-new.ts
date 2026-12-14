import { z } from "zod";
import { COUNTIES, LINK_KINDS, ORIGIN_LEVELS, SHOP_ROLES, type LinkKind, type OriginLevel, type ShopRole } from "@/lib/types";
import { httpsUrlSchema } from "./url";
import { googleMapsUrlOk, linkHostOk } from "./links";

// 建議店家 /shops/new 的表單（spec/02-pages.md「建議店家」、milestones/M09-add-shop.md）。
// 長度與格式照 docs/sql/0001 的 shops check；前端與 server action 共用。

export const MAX_SUGGESTED_LINKS = 5;
// 表單上可選的社群與商店類型（官網另外一格）
export const SUGGEST_LINK_KINDS = (Object.keys(LINK_KINDS) as LinkKind[]).filter((k) => k !== "website");

const text = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((s) => (s === "" ? null : s));

const optionalHttps = z
  .string()
  .trim()
  .transform((s) => (s === "" ? null : s))
  .pipe(httpsUrlSchema.nullable());

export const newShopSchema = z
  .object({
    name: z.string().trim().min(1, "請填店名").max(80, "店名最多 80 個字"),
    roles: z
      .array(z.enum(Object.keys(SHOP_ROLES) as [ShopRole, ...ShopRole[]]))
      .min(1, "至少選一個角色")
      .max(2),
    categories: z.array(z.string().regex(/^[a-z0-9-]+$/)).min(1, "至少選一個類別").max(8, "類別最多選 8 個"),
    isOnlineOnly: z.boolean(),
    county: z.union([z.enum(COUNTIES), z.literal("")]),
    address: text(200, "地址最多 200 個字"),
    googleMapsUrl: z
      .string()
      .trim()
      .transform((s) => (s === "" ? null : s))
      .refine((s) => s === null || googleMapsUrlOk(s), "請貼 Google 地圖的分享連結（https://maps.app.goo.gl/…）"),
    website: optionalHttps.refine((s) => s === null || linkHostOk("website", s), "官網網址格式不正確"),
    links: z
      .array(z.object({ kind: z.enum(SUGGEST_LINK_KINDS as [LinkKind, ...LinkKind[]]), url: z.string().trim() }))
      .max(MAX_SUGGESTED_LINKS, `社群與商店連結最多 ${MAX_SUGGESTED_LINKS} 個`)
      .superRefine((links, ctx) => {
        links.forEach((l, i) => {
          if (!linkHostOk(l.kind, l.url)) {
            ctx.addIssue({
              code: "custom",
              path: [i],
              message: `第 ${i + 1} 個連結要是 https:// 開頭、而且是${LINK_KINDS[l.kind]}的官方網址`,
            });
          }
        });
      }),
    originLevels: z
      .array(z.enum(Object.keys(ORIGIN_LEVELS) as [OriginLevel, ...OriginLevel[]]))
      .min(1, "至少選一個產地等級")
      .refine((a) => a.some((o) => o !== "not_taiwan"), "不能只選「非台灣製造」"),
    companyName: text(100, "公司名稱最多 100 個字"),
    taxId: z
      .string()
      .trim()
      .transform((s) => (s === "" ? null : s))
      .refine((s) => s === null || /^[0-9]{8}$/.test(s), "統一編號是 8 碼數字"),
    originNote: text(500, "產地證據說明最多 500 個字"),
    evidenceUrl: optionalHttps,
    turnstileToken: z.string().max(4096),
  })
  .superRefine((v, ctx) => {
    if (!v.isOnlineOnly && v.county === "") {
      ctx.addIssue({ code: "custom", path: ["county"], message: "請選縣市；沒有實體店面請勾「這是網路商店」" });
    }
  });

export type NewShopInput = z.infer<typeof newShopSchema>;

// FormData → 物件（多選欄位取全部值；連結是 linkKind[i]／linkUrl[i] 成對）
export function newShopFormToObject(form: FormData) {
  const one = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  const all = (k: string) => form.getAll(k).filter((v): v is string => typeof v === "string");
  const kinds = all("linkKind");
  const urls = all("linkUrl");
  const links = kinds
    .map((kind, i) => ({ kind, url: (urls[i] ?? "").trim() }))
    .filter((l) => l.url !== "");
  return {
    name: one("name"),
    roles: all("roles"),
    categories: all("categories"),
    isOnlineOnly: one("isOnlineOnly") === "on",
    county: one("county"),
    address: one("address"),
    googleMapsUrl: one("googleMapsUrl"),
    website: one("website"),
    links,
    originLevels: all("originLevels"),
    companyName: one("companyName"),
    taxId: one("taxId"),
    originNote: one("originNote"),
    evidenceUrl: one("evidenceUrl"),
    turnstileToken: one("cf-turnstile-response"),
  };
}

// 中文店名轉不出拼音，slug 用「shop-」加 10 碼隨機英數（撞到就重試）
export function randomShopSlug(rand: () => number = Math.random): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  for (let i = 0; i < 10; i++) s += chars[Math.floor(rand() * chars.length)];
  return `shop-${s}`;
}

// 寫進 shops 的欄位：路人新增一律未確認、店家標示、資料來源 user（RLS 也會擋）。
// 官網不寫進 shops.website（店家頁的「前往官網」會直接顯示），改成 shop_links 的路人提供，確認後才公開。
export function toShopRow(v: NewShopInput, userId: string, slug: string) {
  return {
    slug,
    name: v.name,
    roles: v.roles,
    categories: v.categories,
    is_online_only: v.isOnlineOnly,
    county: v.isOnlineOnly ? null : v.county || null,
    address: v.isOnlineOnly ? null : v.address,
    google_maps_url: v.isOnlineOnly ? null : v.googleMapsUrl,
    origin_levels: v.originLevels,
    company_name: v.companyName,
    tax_id: v.taxId,
    origin_note: v.originNote,
    evidence_url: v.evidenceUrl,
    created_by: userId,
    status: "published" as const,
    origin_verification: "self_declared" as const,
    data_sources: ["user"],
    is_verified: false,
    confirmed_via: null,
  };
}

export function toLinkRows(v: NewShopInput, shopId: string, userId: string) {
  const rows: { shop_id: string; kind: LinkKind; url: string; source: "suggested"; created_by: string }[] = [];
  const seen = new Set<string>();
  const push = (kind: LinkKind, url: string) => {
    if (seen.has(url)) return;
    seen.add(url);
    rows.push({ shop_id: shopId, kind, url, source: "suggested", created_by: userId });
  };
  if (v.website) push("website", v.website);
  v.links.forEach((l) => push(l.kind, l.url));
  return rows;
}
