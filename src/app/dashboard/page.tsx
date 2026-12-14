import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState";
import { loginPath } from "@/lib/auth/routes";
import { getSessionUser } from "@/lib/auth/server";
import { getOwnedShops } from "@/lib/data/claims";

export const metadata: Metadata = { title: "店家後台", robots: { index: false } };
export const dynamic = "force-dynamic";

// 店家後台入口：列出我認領通過的店
export default async function DashboardHome() {
  const session = await getSessionUser();
  if (!session) redirect(loginPath("/dashboard"));
  const shops = await getOwnedShops(session.supabase, session.user.id);
  if (shops.length === 1) redirect(`/dashboard/${shops[0].id}`);
  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-4">
      <h1 className="text-2xl font-bold">店家後台</h1>
      {shops.length === 0 ? (
        <EmptyState title="你還沒有認領通過的店家。" description="到店家頁按「認領這家店」申請。" />
      ) : (
        <ul className="list-disc pl-5">
          {shops.map((s) => (
            <li key={s.id}>
              <Link href={`/dashboard/${s.id}`} className="underline">{s.name}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
