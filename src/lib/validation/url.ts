import { z } from "zod";

// 外部連結只收 https（spec/07-security.md「釣魚連結」）：擋 javascript:、data:、http:、帳密、連接埠。
// 規則和 SQL 的 link_host_ok 前半一致：^https://[A-Za-z0-9.-]+(/[^[:space:]]*)?$，最長 500 字。
const HTTPS_URL = /^https:\/\/[A-Za-z0-9.-]+(\/[^\s]*)?$/;

export const httpsUrlSchema = z
  .string()
  .trim()
  .max(500)
  .regex(HTTPS_URL, "網址要以 https:// 開頭")
  .refine((s) => {
    try {
      const u = new URL(s);
      return u.protocol === "https:" && !u.username && !u.password && !u.port;
    } catch {
      return false;
    }
  }, "網址格式不正確");

// 畫面輸出用：合格就回傳網址，不合格回傳 null（不顯示連結）
export function safeExternalHref(url: string | null | undefined): string | null {
  if (!url) return null;
  const r = httpsUrlSchema.safeParse(url);
  return r.success ? r.data : null;
}

// 外部連結統一的 rel（spec/07-security.md「輸出」）
export const EXTERNAL_REL = "nofollow ugc noopener noreferrer";
