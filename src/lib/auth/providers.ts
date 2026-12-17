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

/**
 * 開發環境專用的 Email 登入連結（12/16，開發庫讀不到正式庫的 Google／LINE 金鑰）。
 * 只有 NODE_ENV 不是 production 且 DEV_EMAIL_LOGIN=1 才開，正式網站永遠關閉。
 */
export function devEmailLoginEnabled(env: NodeJS.ProcessEnv = process.env) {
  return hasSupabase && env.NODE_ENV !== "production" && env.DEV_EMAIL_LOGIN === "1";
}

export function canUnlink(key: AuthProviderKey, providers: string[]) {
  const other = key === "google" ? "line" : "google";
  return enabledProviders()[other] && providers.includes(AUTH_PROVIDERS[other].supabaseId);
}

export function linkFailure(key: AuthProviderKey, code?: string | null) {
  return code === "identity_already_exists" ? `/me?conflict=${key}` : "/me?link_error=1";
}
