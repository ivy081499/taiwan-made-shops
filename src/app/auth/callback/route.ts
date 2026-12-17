import { isAuthProviderKey, linkFailure } from "@/lib/auth/providers";
import { NextResponse, type NextRequest } from "next/server";
import { loginErrorPath, onboardingPath, safeNextPath } from "@/lib/auth/routes";
import { createAuthClient } from "@/lib/auth/server";
import { needsOnboarding } from "@/lib/data/me";

// Google／LINE 登入完成後回到這裡：用 code 換 session（寫 HttpOnly cookie），
// 第一次登入或條款改版沒重新同意 → /onboarding?next=…；其他 → next（只接受站內相對路徑）
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const link = url.searchParams.get("link");
  const linking = isAuthProviderKey(link);
  const next = linking ? `/me?linked=${link}` : safeNextPath(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  const to = (path: string) => {
    const res = NextResponse.redirect(new URL(path, url.origin));
    res.headers.set("Cache-Control", "no-store");
    return res;
  };

  const supabase = await createAuthClient();
  if (!supabase || !code || url.searchParams.has("error")) return to(linking ? linkFailure(link, url.searchParams.get("error_code")) : loginErrorPath(next));

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return to(linking ? linkFailure(link, error?.code) : loginErrorPath(next));

  try {
    if (await needsOnboarding(supabase, data.user.id)) return to(onboardingPath(next));
  } catch {
    // 讀不到會員資料時先送去 onboarding，那裡會再檢查一次
    return to(onboardingPath(next));
  }
  return to(next);
}
