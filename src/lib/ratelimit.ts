import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

// 依 IP 限速（spec/07-security.md「機器人、灌水」）：次數記在資料庫 rate_limit_hits，只存 IP 雜湊。
// 資料庫出錯時一律不放行（匿名寫入寧可擋下）。

export function ipFromHeaders(h: Headers): string | null {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

export function hashIp(ip: string): string {
  const salt = process.env.RATE_LIMIT_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

export async function hitRateLimit(bucket: string, ip: string | null, max: number, windowSeconds: number): Promise<boolean> {
  if (!ip) return false;
  try {
    const { data, error } = await createAdminClient().rpc("hit_rate_limit", {
      p_bucket: bucket,
      p_key_hash: hashIp(ip),
      p_max: max,
      p_window: `${windowSeconds} seconds`,
    });
    return !error && data === true;
  } catch {
    return false;
  }
}
