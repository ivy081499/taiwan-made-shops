import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { deleteFeedbackAction, setFeedbackStatusAction } from "@/lib/actions/admin-feedback";
import { requireAdmin } from "@/lib/auth/admin";
import { getFeedbackDetail, listFeedback, type FeedbackTab } from "@/lib/data/admin";
import { Detail, ListWithDetail, Row, fmt, hrefWith } from "../_components/Detail";

export const metadata = { title: "網站建議" };
type Props = { searchParams: Promise<Record<string, string | undefined>> };

const TABS: { v: FeedbackTab; label: string }[] = [
  { v: "new", label: "未處理" },
  { v: "done", label: "已處理" },
];

// 網站建議（12/16，spec/05-auth-admin.md）：只有管理員看得到；內容一律當純文字顯示
export default async function AdminFeedback({ searchParams }: Props) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const tab: FeedbackTab = sp.tab === "done" ? "done" : "new";
  const params = { page, tab: tab === "done" ? "done" : "" };
  const { supabase } = await requireAdmin();
  const [{ rows, totalPages }, detail] = await Promise.all([
    listFeedback(supabase, tab, page),
    sp.id && /^[0-9a-f-]{36}$/i.test(sp.id) ? getFeedbackDetail(supabase, sp.id) : Promise.resolve(null),
  ]);

  const list = (
    <div className="flex flex-col gap-4">
      {rows.length === 0 ? (
        <EmptyState title={tab === "new" ? "沒有未處理的建議。" : "沒有已處理的建議。"} />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {rows.map((f) => (
            <li key={f.id}>
              <Link href={hrefWith("/admin/feedback", params, { id: f.id })} className="flex flex-col gap-1 px-3 py-2 hover:bg-surface-muted">
                <span className="line-clamp-2 break-words">{f.body}</span>
                <span className="flex flex-wrap gap-x-3 text-sm text-text-muted">
                  <span>{fmt(f.created_at)}</span>
                  {f.page_path && <span>{f.page_path}</span>}
                  {f.media_paths.length > 0 && <span>附件 {f.media_paths.length}</span>}
                  {f.contact_email && <span>有留 Email</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} hrefFor={(p) => hrefWith("/admin/feedback", params, { page: p })} />
    </div>
  );

  let panel = null;
  if (detail) {
    const f = detail.feedback;
    panel = (
      <Detail title="網站建議" closeHref={hrefWith("/admin/feedback", params, {})}>
        <dl className="flex flex-col gap-1">
          <Row label="送出">{fmt(f.created_at)}</Row>
          <Row label="狀態">{f.status === "new" ? "未處理" : "已處理"}</Row>
          {f.page_path && (
            <Row label="來源頁">
              <Link href={f.page_path} className="break-all underline">{f.page_path}</Link>
            </Row>
          )}
          {f.contact_email && (
            <Row label="聯絡 Email">
              <a href={`mailto:${encodeURIComponent(f.contact_email).replace("%40", "@")}`} className="break-all underline">{f.contact_email}</a>
            </Row>
          )}
          {f.user_agent && <Row label="瀏覽器">{f.user_agent}</Row>}
        </dl>
        <section className="flex flex-col gap-1">
          <h3 className="font-semibold">內容</h3>
          <p className="whitespace-pre-wrap break-words text-sm">{f.body}</p>
        </section>
        {detail.media.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="font-semibold">照片影片（連結 5 分鐘內有效）</h3>
            <ul className="flex flex-col gap-2">
              {detail.media.map((m, i) =>
                m.url ? (
                  <li key={m.path}>
                    {m.kind === "video" ? (
                      <video src={m.url} controls preload="metadata" className="max-h-64 w-full rounded-md bg-surface-muted" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- 簽名網址會過期，不走 next/image
                      <img src={m.url} alt={`附件 ${i + 1}`} className="max-h-64 w-full rounded-md object-contain" />
                    )}
                    <a href={m.url} target="_blank" rel="noopener noreferrer" className="text-sm underline">開新分頁看原檔</a>
                  </li>
                ) : (
                  <li key={m.path} className="text-sm">附件 {i + 1}（讀不到）</li>
                ),
              )}
            </ul>
          </section>
        )}
        <div className="flex flex-wrap items-start gap-2">
          <form action={setFeedbackStatusAction}>
            <input type="hidden" name="id" value={f.id} />
            <input type="hidden" name="status" value={f.status === "new" ? "done" : "new"} />
            <Button type="submit" variant="secondary">{f.status === "new" ? "標為已處理" : "改回未處理"}</Button>
          </form>
          <details className="rounded-md border border-border p-2 [&[open]]:bg-surface-muted">
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium">刪除</summary>
            <form action={deleteFeedbackAction} className="mt-2 flex flex-col gap-2">
              <input type="hidden" name="id" value={f.id} />
              <p className="text-sm">刪除後內容和附件都救不回來。</p>
              <Button type="submit" variant="danger">確定刪除</Button>
            </form>
          </details>
        </div>
      </Detail>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">網站建議</h1>
      {sp.failed && <p role="alert" className="text-danger">操作未完成，請重新確認建議與附件狀態後再試。</p>}
      <nav aria-label="篩選" className="flex gap-2">
        {TABS.map((s) => (
          <Link
            key={s.v}
            href={hrefWith("/admin/feedback", {}, { tab: s.v === "new" ? "" : s.v })}
            aria-current={tab === s.v ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md border px-3 ${tab === s.v ? "border-primary bg-primary-surface font-semibold" : "border-border"}`}
          >
            {s.label}
          </Link>
        ))}
      </nav>
      <ListWithDetail list={list} detail={panel} />
    </div>
  );
}
