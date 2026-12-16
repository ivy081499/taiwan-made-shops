"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { siteOrigin } from "@/lib/auth/origin";
import { AUTH_PROVIDERS, devEmailLoginEnabled, enabledProviders } from "@/lib/auth/providers";
import { loginErrorPath, safeNextPath } from "@/lib/auth/routes";
import { createAuthClient } from "@/lib/auth/server";
import { formToObject } from "@/lib/validation/account";

const signInSchema = z.object({
  provider: z.enum(["google", "line"]),
  next: z.string().optional(),
});

// 按「用 Google／LINE 登入」：在伺服器向 Supabase 要登入網址（PKCE 驗證碼存在 HttpOnly cookie），再導過去
export async function signInWithProvider(formData: FormData) {
  const parsed = signInSchema.safeParse(formToObject(formData));
  const next = safeNextPath(formData.get("next"));
  if (!parsed.success || !enabledProviders()[parsed.data.provider]) redirect(loginErrorPath(next));

  const supabase = await createAuthClient();
  if (!supabase) redirect(loginErrorPath(next));

  const origin = await siteOrigin();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: AUTH_PROVIDERS[parsed.data.provider].supabaseId,
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      skipBrowserRedirect: true,
    },
  });
  if (error || !data.url) redirect(loginErrorPath(next));
  redirect(data.url);
}

// 開發環境專用：寄登入連結到 Email（正式網站 devEmailLoginEnabled() 永遠是 false）
export async function signInWithDevEmail(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const email = z.string().trim().email().max(254).safeParse(formData.get("email"));
  if (!devEmailLoginEnabled() || !email.success) redirect(loginErrorPath(next));
  const supabase = await createAuthClient();
  if (!supabase) redirect(loginErrorPath(next));
  const origin = await siteOrigin();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: true },
  });
  if (error) redirect(loginErrorPath(next));
  redirect(`/login?sent=1&next=${encodeURIComponent(next)}`);
}

// 登出：清掉這台裝置的登入 cookie，回到 next（預設首頁）
export async function signOut(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const supabase = await createAuthClient();
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  redirect(next);
}
