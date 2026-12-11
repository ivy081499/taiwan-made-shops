import "server-only";
import { headers } from "next/headers";

// 網站自己的 origin，用來組登入完成後的回呼網址。
// 優先用 NEXT_PUBLIC_SITE_URL（不信任請求帶來的 Host）；沒設時才用請求的 Host（本機開發）。
// Supabase 只會導回 Auth 設定裡「Redirect URLs」允許的網址，所以就算 Host 被竄改也導不出去。
export async function siteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // 設錯就改用 Host
    }
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
