import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Supabase（資料、登入、私人文件）、Cloudflare R2（照片影片）、Turnstile（防機器人）、Google 地圖嵌入
const SUPABASE = "https://*.supabase.co";
const TURNSTILE = "https://challenges.cloudflare.com";
// Cloudflare R2：公開讀取網址（照片影片）與預簽上傳網址
// 有設定公開網域就只允許它；沒設定時才暫用 *.r2.dev（萬用字元等於任何人的 bucket 都能載入）
const MEDIA = process.env.NEXT_PUBLIC_MEDIA_BASE_URL
  ? new URL(process.env.NEXT_PUBLIC_MEDIA_BASE_URL).origin
  : "https://*.r2.dev";
const R2_UPLOAD = "https://*.r2.cloudflarestorage.com";

const csp = [
  "default-src 'self'",
  // Next.js 需要 inline script；開發模式另外需要 eval
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${TURNSTILE}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${SUPABASE} ${MEDIA}`,
  `media-src 'self' blob: ${SUPABASE} ${MEDIA}`,
  "font-src 'self'",
  `connect-src 'self' ${SUPABASE} wss://*.supabase.co ${R2_UPLOAD}`,
  `frame-src ${TURNSTILE} https://www.google.com`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  // e2e 的開發伺服器用自己的建置資料夾，不和 Ivy 本機開著的網站共用 .next（12/16：共用會把本機網站弄壞）
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // 檢舉的證據檔合計 4MB（src/lib/validation/report.ts），預設 1MB 不夠
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
