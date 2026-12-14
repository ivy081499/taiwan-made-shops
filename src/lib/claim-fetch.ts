import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// 社群驗證碼認領：伺服器去抓申請人貼的網址（spec/05-auth-admin.md 第 4 步）。防 SSRF：
// 1. 只收 https、網址的網域要是那個連結的網域或它的子網域
// 2. 解析出的 IP 不能是內網、本機、保留位址
// 3. 不跟隨轉址、8 秒逾時、最多讀 1MB

const MAX_BYTES = 1024 * 1024;
const TIMEOUT_MS = 8000;

export function sameSite(linkUrl: string, postUrl: string): boolean {
  try {
    const a = new URL(linkUrl);
    const b = new URL(postUrl);
    if (b.protocol !== "https:" || b.username || b.password || b.port) return false;
    const base = a.hostname.replace(/^(www|m)\./, "");
    return b.hostname === base || b.hostname.endsWith(`.${base}`);
  } catch {
    return false;
  }
}

export function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) return isPrivateIp(v.slice(7));
    return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
  );
}

// 把 HTML 變成純文字（只用來找驗證碼與存證，不會顯示成 HTML）
export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type FetchResult = { ok: true; text: string } | { ok: false; reason: "bad_url" | "blocked" | "unreachable" };

export async function fetchPostText(linkUrl: string, postUrl: string): Promise<FetchResult> {
  if (!sameSite(linkUrl, postUrl)) return { ok: false, reason: "bad_url" };
  const host = new URL(postUrl).hostname;
  try {
    const addrs = await lookup(host, { all: true });
    if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) return { ok: false, reason: "blocked" };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
  try {
    const res = await fetch(postUrl, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; site-claim-check)" },
      cache: "no-store",
    });
    if (!res.ok || !res.body) return { ok: false, reason: "unreachable" };
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
    }
    await reader.cancel().catch(() => {});
    const html = new TextDecoder().decode(Buffer.concat(chunks).subarray(0, MAX_BYTES));
    return { ok: true, text: htmlToText(html) };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}
