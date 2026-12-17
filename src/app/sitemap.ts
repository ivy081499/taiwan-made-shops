import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/components/sections/seo";
import { publishedEntries, sitemapIds } from "@/lib/data/sitemap";

// 只列上架的店家與商品；隱藏或下架的自動不在裡面（M5 驗收）
export const revalidate = 3600;

const STATIC_PATHS = ["/", "/search", "/about", "/terms", "/privacy"];

export function generateSitemaps() {
  return sitemapIds.map((id) => ({ id }));
}

export default async function sitemap({ id }: { id: string | number }): Promise<MetadataRoute.Sitemap> {
  // Next 15 在路由處理時會把數字 id 轉成字串。
  const index = Number(id);
  if (!sitemapIds.includes(index) || String(index) !== String(id)) return [];

  const paths = index === 0 ? STATIC_PATHS : [];
  const section = index === 0 ? "shops" : "products";
  const entries = await publishedEntries(index);
  return [
    ...paths.map((p) => ({ url: absoluteUrl(p) })),
    ...entries.map((entry) => ({
      url: absoluteUrl(`/${section}/${entry.slug}`),
      lastModified: entry.updated_at,
    })),
  ];
}
