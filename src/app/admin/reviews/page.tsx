import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { requireAdmin } from "@/lib/auth/admin";
import { COPY_ADMIN } from "@/lib/copy-admin";
import { listReviews } from "@/lib/data/admin";
import { ActionForm } from "../_components/ActionForm";
import { fmt, hrefWith } from "../_components/Detail";

export const metadata = { title: "評論" };
type Props = { searchParams: Promise<Record<string, string | undefined>> };

const STATUS: Record<string, string> = { published: "公開", hidden: "隱藏", removed: "已下架" };
const FILTERS = [
  { status: "", label: "全部" },
  { status: "published", label: "公開" },
  { status: "hidden", label: "隱藏" },
  { status: "awaiting", label: "等補證據" },
  { status: "removed", label: "已下架" },
];

// 評論：可依店家、狀態、是否有證據篩選；隱藏、恢復、移除、要求補證據
export default async function AdminReviews({ searchParams }: Props) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = FILTERS.some((f) => f.status === sp.status) ? (sp.status ?? "") : "";
  const shop = sp.shop && /^[0-9a-f-]{36}$/i.test(sp.shop) ? sp.shop : "";
  const evidence = sp.evidence === "yes" || sp.evidence === "no" ? sp.evidence : "";
  const params = { page, status, shop, evidence };
  const { supabase } = await requireAdmin();
  const { rows, totalPages } = await listReviews(supabase, page, { status, shop, evidence });
  const now = Date.now();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">評論</h1>
      <nav aria-label="篩選" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.label}
            href={hrefWith("/admin/reviews", params, { status: f.status, page: 1 })}
            aria-current={f.status === status ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md border px-3 ${f.status === status ? "border-primary bg-primary-surface font-semibold" : "border-border"}`}
          >
            {f.label}
          </Link>
        ))}
        <Link href={hrefWith("/admin/reviews", params, { evidence: evidence === "yes" ? "" : "yes", page: 1 })} className="inline-flex min-h-11 items-center rounded-md border border-border px-3">
          {evidence === "yes" ? "✓ " : ""}有附證據
        </Link>
        {shop && (
          <Link href={hrefWith("/admin/reviews", params, { shop: "", page: 1 })} className="inline-flex min-h-11 items-center underline">
            清除店家篩選
          </Link>
        )}
      </nav>
      {rows.length === 0 ? (
        <EmptyState title={COPY_ADMIN.empty.reviews} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => {
            const overdue = r.evidence_due_at && new Date(r.evidence_due_at).getTime() < now;
            return (
              <li key={r.id} className="flex flex-col gap-2 rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Link href={hrefWith("/admin/reviews", params, { shop: r.shop_id, page: 1 })} className="font-medium underline">
                    {r.shops?.name}
                  </Link>
                  <span>{r.quality_score} 星</span>
                  <span className="text-text-muted">{r.author?.display_name}・{fmt(r.created_at)}{r.edited_at ? "・已編輯" : ""}</span>
                  {r.status !== "published" && <Badge tone="warning">{STATUS[r.status]}</Badge>}
                  {r.evidence_due_at && <Badge tone={overdue ? "danger" : "warning"}>補證據期限 {fmt(r.evidence_due_at)}{overdue ? "（已過期）" : ""}</Badge>}
                </div>
                <p className="whitespace-pre-wrap break-words">{r.body}</p>
                {r.status_reason && <p className="text-sm text-text-muted">原因：{r.status_reason}</p>}
                <div className="grid gap-2 sm:grid-cols-2">
                  {r.status === "published" && <ActionForm fn="moderate" label="隱藏" hidden={{ targetId: r.id, action: "hide_review" }} />}
                  {r.status !== "published" && <ActionForm fn="moderate" label="恢復公開" hidden={{ targetId: r.id, action: "unhide_review" }} />}
                  {r.status !== "removed" && (
                    <ActionForm fn="moderate" label="要求補證據" dueDays hidden={{ targetId: r.id, action: "request_evidence" }} />
                  )}
                  {r.status !== "removed" && (
                    <ActionForm fn="moderate" label="移除" variant="danger" hidden={{ targetId: r.id, action: "remove_review" }} />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} hrefFor={(p) => hrefWith("/admin/reviews", params, { page: p })} />
    </div>
  );
}
