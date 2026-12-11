import type { Shop } from "@/lib/types";
import { safeExternalHref } from "@/lib/validation/url";

// SEO 與地圖連結的純函式（vitest 測）。之後可搬到 src/lib/（要主線決定）。

const FALLBACK_SITE = "http://localhost:3000";

export function siteUrl(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || FALLBACK_SITE).origin;
  } catch {
    return FALLBACK_SITE;
  }
}

export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl()).toString();
}

// 分享預覽的描述：去掉換行、最多 max 字
export function summarize(text: string | null | undefined, max = 120): string | undefined {
  const t = text?.replace(/\s+/g, " ").trim();
  if (!t) return undefined;
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

// JSON-LD 放進 <script> 前的跳脫：`<`、`>`、`&` 都轉成 \uXXXX，
// 店家介紹裡就算有 </script> 也跑不出 script 標籤
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

// 店家 LocalBusiness（spec/07-security.md「SEO」：名稱、地址、縣市、網站）
export function shopJsonLd(shop: Shop, pageUrl: string): Record<string, unknown> {
  const website = safeExternalHref(shop.website);
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: shop.name,
    url: pageUrl,
  };
  if (shop.description) data.description = summarize(shop.description, 300);
  if (website) data.sameAs = [website];
  if (!shop.is_online_only && (shop.address || shop.county)) {
    data.address = {
      "@type": "PostalAddress",
      ...(shop.address ? { streetAddress: shop.address } : {}),
      ...(shop.county ? { addressRegion: shop.county } : {}),
      addressCountry: "TW",
    };
  }
  return data;
}

const MAPS_HOSTS = ["maps.app.goo.gl", "goo.gl", "google.com", "www.google.com", "maps.google.com"];

// 「在 Google 地圖開啟」按鈕網址（spec/02-pages.md「店家地圖」）：
// 1. 有 google_maps_url 用它；2. 沒有但有地址就用「店名 地址」搜尋；3. 純網店或沒地址不顯示
export function googleMapsHref(shop: Pick<Shop, "name" | "address" | "google_maps_url" | "is_online_only">): string | null {
  if (shop.is_online_only) return null;
  const given = safeExternalHref(shop.google_maps_url);
  if (given) {
    const u = new URL(given);
    const okHost = MAPS_HOSTS.includes(u.hostname);
    const okPath = u.hostname === "maps.app.goo.gl" || u.hostname === "maps.google.com" || u.pathname.startsWith("/maps");
    if (okHost && okPath) return given;
  }
  if (!shop.address) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.name} ${shop.address}`)}`;
}
