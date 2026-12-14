import { hasSupabase } from "@/lib/supabase/env";

// 登入方式（spec/05-auth-admin.md「登入設定」）。LINE 用 Supabase 自訂登入，代號 custom:line。
export const AUTH_PROVIDERS = {
  google: { supabaseId: "google" },
  line: { supabaseId: "custom:line" },
} as const;
export type AuthProviderKey = keyof typeof AUTH_PROVIDERS;

export function isAuthProviderKey(v: unknown): v is AuthProviderKey {
  return v === "google" || v === "line";
}

/**
 * 哪些登入方式已經在 Supabase 設好。Supabase 沒有公開 API 能問「這個登入方式開了沒」，
 * 所以用伺服器環境變數 AUTH_PROVIDERS（逗號分隔，例如 google,line）明講；沒設就全部停用。
 */
export function enabledProviders(env: string | undefined = process.env.AUTH_PROVIDERS) {
  const list = new Set((env ?? "").split(",").map((s) => s.trim().toLowerCase()));
  return {
    google: hasSupabase && list.has("google"),
    line: hasSupabase && list.has("line"),
  } satisfies Record<AuthProviderKey, boolean>;
}
