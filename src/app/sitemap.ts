import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/components/sections/seo";
import { getPublishedProductSlugs, getPublishedShopSlugs } from "@/lib/data/sitemap";

// 只列上架的店家與商品；隱藏或下架的自動不在裡面（M5 驗收）
export const revalidate = 3600;

const STATIC_PATHS = ["/", "/search", "/about", "/terms", "/privacy"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [shops, products] = await Promise.all([getPublishedShopSlugs(), getPublishedProductSlugs()]);
  return [
    ...STATIC_PATHS.map((p) => ({ url: absoluteUrl(p) })),
    ...shops.map((s) => ({ url: absoluteUrl(`/shops/${s.slug}`), lastModified: s.updated_at })),
    ...products.map((p) => ({ url: absoluteUrl(`/products/${p.slug}`), lastModified: p.updated_at })),
  ];
}
