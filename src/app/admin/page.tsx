import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { requireAdmin } from "@/lib/auth/admin";
import { getOverview } from "@/lib/data/admin";

export const metadata = { title: "總覽" };

// 總覽：待處理數字卡＋今天的異常數字（spec/05-auth-admin.md、spec/07-security.md「異常偵測」）
export default async function AdminHome() {
  const { supabase } = await requireAdmin();
  const o = await getOverview(supabase);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">總覽</h1>
      <section aria-labelledby="todo" className="flex flex-col gap-3">
        <h2 id="todo" className="text-lg font-semibold">待處理</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {o.cards.map((c) => (
            <li key={c.key}>
              <Link href={c.href} className="block">
                <Card className={c.alert ? "border-danger" : undefined}>
                  <p className="text-sm text-text-muted">{c.label}</p>
                  <p className={`text-3xl font-bold ${c.alert ? "text-danger" : ""}`}>{c.value}</p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {o.autoHidden.length > 0 && (
        <section aria-labelledby="hidden" className="flex flex-col gap-2">
          <h2 id="hidden" className="text-lg font-semibold">被自動隱藏的店家</h2>
          <ul className="list-disc pl-5">
            {o.autoHidden.map((s) => (
              <li key={s.id}>
                <Link href={`/admin/shops?tab=hidden&id=${s.id}`} className="underline">
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {o.overdueEvidence > 0 && (
        <p role="status" className="rounded-md border border-danger px-3 py-2 text-danger">
          有 {o.overdueEvidence} 則評論補證據已過期，請到
          <Link href="/admin/reviews?status=awaiting" className="underline">
            評論
          </Link>
          手動下架或保留。
        </p>
      )}

      {o.bursts.length > 0 && (
        <section aria-labelledby="bursts" className="flex flex-col gap-2">
          <h2 id="bursts" className="text-lg font-semibold text-danger">評論暴增（1 小時內）</h2>
          <ul className="list-disc pl-5">
            {o.bursts.map((b) => (
              <li key={b.shopId}>
                <Link href={`/admin/reviews?shop=${b.shopId}`} className="underline">
                  {b.name}
                </Link>
                ：{b.count} 則
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="today" className="flex flex-col gap-3">
        <h2 id="today" className="text-lg font-semibold">今天</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {o.today.map((t) => (
            <li key={t.key}>
              <Card className={t.spike ? "border-danger" : undefined}>
                <p className="text-sm text-text-muted">{t.label}</p>
                <p className={`text-2xl font-bold ${t.spike ? "text-danger" : ""}`}>
                  {t.value}
                  {t.spike && <span className="ml-2 text-sm">暴增</span>}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
