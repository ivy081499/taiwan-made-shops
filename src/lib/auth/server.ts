import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from "@/lib/supabase/env";
import { AUTH_COOKIE_OPTIONS } from "./cookies";

// 帶登入狀態的 server client，cookie 一律用 AUTH_COOKIE_OPTIONS（HttpOnly、Secure、SameSite=Lax）。
// TODO(主線)：src/lib/supabase/server.ts 的 createClient 也該加 cookieOptions: AUTH_COOKIE_OPTIONS，加好後這裡可改用它。
export async function createAuthClient() {
  if (!hasSupabase) return null;
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, { ...options, ...AUTH_COOKIE_OPTIONS }),
          );
        } catch {
          // Server Component 裡不能寫 cookie；middleware 會負責更新 session
        }
      },
    },
  });
}

export type AuthClient = NonNullable<Awaited<ReturnType<typeof createAuthClient>>>;

// 目前登入的人（getUser 會向 Supabase 驗證，不只讀 cookie）；沒設定 Supabase 或沒登入回 null
export async function getSessionUser(): Promise<{ supabase: AuthClient; user: User } | null> {
  const supabase = await createAuthClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { supabase, user: data.user };
}
