import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { exportMyData } from "@/lib/data/me";

// 「下載我的資料」：只用本人的登入 cookie 查，每個查詢都限定本人（RLS 也只給本人）
export async function GET() {
  const session = await getSessionUser();
  if (!session) return new NextResponse(null, { status: 401, headers: { "Cache-Control": "no-store" } });

  try {
    const data = await exportMyData(session.supabase, session.user);
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="my-data-${date}.json"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse(null, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
