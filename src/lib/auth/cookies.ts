// Supabase 登入 cookie 的設定（spec/07-security.md「Cookie」：HttpOnly、Secure、SameSite=Lax）
// HttpOnly 代表瀏覽器端的 Supabase client 讀不到登入狀態：登入、登出、讀會員資料一律在伺服器做。
// Secure：正式環境一定加；本機 next dev 是 http，加了瀏覽器會丟掉 cookie（localhost 以外）。
export const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;
