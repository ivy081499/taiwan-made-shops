import "server-only";
import { notFound } from "next/navigation";
import { getSessionUser, type AuthClient } from "./server";

// 管理後台的第二道關（第一道是 middleware）：每個頁面與 server action 開頭都呼叫。
// 不是管理員一律 404，不透露後台存在（spec/05-auth-admin.md「管理後台」規則）。
export async function requireAdmin(): Promise<{ supabase: AuthClient; userId: string }> {
  const session = await getSessionUser();
  if (!session) notFound();
  const { data, error } = await session.supabase.rpc("is_admin");
  if (error || data !== true) notFound();
  return { supabase: session.supabase, userId: session.user.id };
}

// server action 用：不是管理員就回 null（action 裡不丟 404）
export async function adminOrNull() {
  const session = await getSessionUser();
  if (!session) return null;
  const { data, error } = await session.supabase.rpc("is_admin");
  if (error || data !== true) return null;
  return { supabase: session.supabase, userId: session.user.id };
}
