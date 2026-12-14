// 登入相關的網址規則（純函式，middleware 與 server 都能用）

// 要登入才能開的頁面（spec/02-pages.md：/me 本人、/onboarding 首次登入者、/shops/new 建議店家、/dashboard 店家後台）
const PROTECTED_PREFIXES = ["/me", "/onboarding", "/shops/new", "/dashboard"];

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// 登入流程自己的頁面：next 指回這些會繞圈，一律改回首頁
const AUTH_PATHS = ["/login", "/onboarding", "/auth"];

function isAuthPath(pathname: string): boolean {
  return AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

const BASE = "http://next.invalid";
const MAX_LENGTH = 512;
// 控制字元：瀏覽器解析網址時會把 \t \n \r 拿掉，「/\t/evil.com」會變成「//evil.com」
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

// 只接受「一個斜線開頭」的站內路徑：擋 //evil.com、/\evil.com、https://evil.com、控制字元
function hasSafeShape(s: string): boolean {
  return s.startsWith("/") && !s.startsWith("//") && !s.includes("\\") && !CONTROL_CHARS.test(s);
}

/**
 * 登入完成後要導去的頁面（spec/05-auth-admin.md：next 只接受站內相對路徑）。
 * 不合格一律回 fallback。編碼過的變形（%2F%2F、%5C、重複編碼）解碼後再檢查一次。
 */
export function safeNextPath(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_LENGTH) return fallback;
  if (/\s/.test(raw)) return fallback;

  // 最多解三層：每一層都要長得像站內路徑
  let current = raw;
  for (let i = 0; i < 3; i++) {
    if (!hasSafeShape(current)) return fallback;
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return fallback;
    }
    if (decoded === current) break;
    current = decoded;
  }
  if (!hasSafeShape(current)) return fallback;

  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;

  const out = `${url.pathname}${url.search}${url.hash}`;
  // 「/.//evil.com」正規化後 pathname 會變成 //evil.com，輸出前再擋一次
  if (!hasSafeShape(out) || isAuthPath(url.pathname)) return fallback;
  return out;
}

// /login?next=… 的網址（next 先過濾）
export function loginPath(next?: string | null): string {
  const safe = safeNextPath(next, "");
  return safe ? `/login?next=${encodeURIComponent(safe)}` : "/login";
}

// 登入失敗回登入頁：/login?error=1&next=…
export function loginErrorPath(next?: string | null): string {
  const safe = safeNextPath(next, "");
  return safe ? `/login?error=1&next=${encodeURIComponent(safe)}` : "/login?error=1";
}

// /onboarding?next=… 的網址
export function onboardingPath(next?: string | null): string {
  const safe = safeNextPath(next, "");
  return safe ? `/onboarding?next=${encodeURIComponent(safe)}` : "/onboarding";
}
