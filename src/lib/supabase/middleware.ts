import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_OPTIONS } from "@/lib/auth/cookies";
import { isProtectedPath, loginPath } from "@/lib/auth/routes";
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from "./env";

// 沒登入開 /me、/onboarding → /login?next=原頁；把這次更新過的 cookie 一起帶上
function redirectToLogin(request: NextRequest, from?: NextResponse) {
  const { pathname, search } = request.nextUrl;
  const res = NextResponse.redirect(new URL(loginPath(`${pathname}${search}`), request.url));
  from?.cookies.getAll().forEach((c) => res.cookies.set(c));
  res.headers.set("Cache-Control", "no-store");
  return res;
}

// /admin 不是管理員一律 404（改寫到不存在的網址），不透露後台存在
function notFoundResponse(request: NextRequest) {
  const res = NextResponse.rewrite(new URL("/404-not-found", request.url));
  res.headers.set("Cache-Control", "no-store");
  return res;
}

const isAdminPath = (p: string) => p === "/admin" || p.startsWith("/admin/");

// 需要登入狀態的請求更新 Supabase 登入 cookie（照 @supabase/ssr 官方寫法），cookie 用 HttpOnly、Secure、SameSite=Lax
export async function updateSession(request: NextRequest) {
  const needsLogin = isProtectedPath(request.nextUrl.pathname);
  let response = NextResponse.next({ request });
  // 匿名首頁和搜尋不讀 session，頁首另由 /auth/me 續期。保留 Server Actions 的驗證。
  const { pathname } = request.nextUrl;
  if ((request.method === "GET" || request.method === "HEAD") &&
      (pathname === "/" || pathname === "/search")) return response;
  // 沒設定 Supabase 時沒有人能登入
  if (!hasSupabase) return needsLogin ? redirectToLogin(request) : response;
  const adminPath = isAdminPath(request.nextUrl.pathname);

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, { ...options, ...AUTH_COOKIE_OPTIONS }),
        );
      },
    },
  });

  // 不要在 createServerClient 和 getUser 之間加其他程式
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if ((needsLogin || adminPath) && !user) return redirectToLogin(request, response);
  if (adminPath) {
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (isAdmin !== true) return notFoundResponse(request);
  }
  return response;
}
