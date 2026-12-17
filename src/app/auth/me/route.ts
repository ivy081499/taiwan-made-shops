import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";

// 頁首用的登入狀態。登入 cookie 是 HttpOnly，瀏覽器端讀不到，只能問伺服器。
// 回 { name, role }；沒登入回 null。不快取，登入、登出、改暱稱後下一次換頁就會更新。
export async function GET() {
  const session = await getSessionUser();
  let me: { name: string; role: string } | null = null;
  if (session) {
    const { data } = await session.supabase
      .from("profiles")
      .select("display_name, role")
      .eq("id", session.user.id)
      .maybeSingle();
    me = { name: data?.display_name || "會員", role: data?.role ?? "user" };
  }
  return NextResponse.json(me, { headers: { "Cache-Control": "private, no-store" } });
}
