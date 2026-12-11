import "server-only";
import { createAnonClient } from "@/lib/supabase/server";
import { SAMPLE_CERTIFICATIONS, SAMPLE_SHOP_LINKS } from "@/lib/sample-data";
import type { Certification, ShopLink } from "@/lib/types";
import { safeExternalHref } from "@/lib/validation/url";

// 店家頁的標章與連結讀取（M5）

const CERT_COLUMNS =
  "id, shop_id, product_id, scheme, cert_no, product_name, product_model, brand, valid_until, source_dataset";
const LINK_COLUMNS = "id, shop_id, kind, url, label, source";

// 有效期限內的排前面，再照標章編號
export async function getCertificationsByShop(shopId: string): Promise<Certification[]> {
  const supabase = createAnonClient();
  let rows: Certification[];
  if (!supabase) {
    rows = SAMPLE_CERTIFICATIONS.filter((c) => c.shop_id === shopId);
  } else {
    const { data, error } = await supabase.from("certifications").select(CERT_COLUMNS).eq("shop_id", shopId).limit(200);
    if (error) throw error;
    rows = (data ?? []) as unknown as Certification[];
  }
  const today = new Date().toISOString().slice(0, 10);
  const valid = (c: Certification) => (isCertValid(c, today) ? 1 : 0);
  return [...rows].sort((a, b) => valid(b) - valid(a) || a.cert_no.localeCompare(b.cert_no));
}

export function isCertValid(c: Certification, today = new Date().toISOString().slice(0, 10)) {
  return c.valid_until !== null && c.valid_until >= today;
}

// 只回傳公開的連結；網址再驗一次 https，不合格的直接不顯示
// 路人提供（suggested）的官網、其他商店 RLS 已擋；其他 suggested 畫面要標「未確認」
export async function getPublicShopLinks(shopId: string): Promise<ShopLink[]> {
  const supabase = createAnonClient();
  let rows: ShopLink[];
  if (!supabase) {
    rows = SAMPLE_SHOP_LINKS.filter((l) => l.shop_id === shopId);
  } else {
    const { data, error } = await supabase.from("shop_links").select(LINK_COLUMNS).eq("shop_id", shopId).limit(20);
    if (error) throw error;
    rows = (data ?? []) as unknown as ShopLink[];
  }
  return rows.filter(
    (l) =>
      safeExternalHref(l.url) !== null &&
      !(l.source === "suggested" && (l.kind === "website" || l.kind === "other_store")),
  );
}
