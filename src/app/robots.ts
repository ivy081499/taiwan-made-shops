import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/components/sections/seo";

// spec/07-security.md「SEO」：擋 /admin、/me、/api（另擋開發用的 /dev）
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/me", "/api", "/dev"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
