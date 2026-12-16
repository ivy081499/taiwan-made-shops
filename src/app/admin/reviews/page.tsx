import Link from "next/link";
import { SearchForm } from "@/components/sections/SearchForm";
import { FilterGroup, FilterPanel, FilterRadio } from "@/components/sections/FilterPanel";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { requireAdmin } from "@/lib/auth/admin";
import { COPY_ADMIN } from "@/lib/copy-admin";
import { listReviews } from "@/lib/data/admin";
import { REPORTED_ORIGINS, type ReportedOrigin } from "@/lib/validation/community-review";
import { ActionForm } from "../_components/ActionForm";
import { fmt, hrefWith } from "../_components/Detail";

export const metadata = { title: "評論" };
type Props = { searchParams: Promise<Record<string, string | undefined>> };

const STATUS: Record<string, string> = { published: "公開", hidden: "隱藏", removed: "已下架" };
const FILTERS = [
  { status: "", label: "全部" },
  { status: "published", label: "公開" },
  { status: "hidden", label: "隱藏" },
  { status: "removed", label: "已下架" },
];

// 評論（12/15 起免登入）：可依店家、狀態篩選；隱藏、恢復、移除（移除時照片影片一併刪）
export default async function AdminReviews({ searchParams }: Props) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = FILTERS.some((f) => f.status === sp.status) ? (sp.status ?? "") : "";
  const shop = sp.shop && /^[0-9a-f-]{36}$/i.test(sp.shop) ? sp.shop : "";
  const params = { page, status, shop };
  const { supabase } = await requireAdmin();
  const { rows, totalPages } = await listReviews(supabase, page, { status, shop });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">評論</h1>
      <SearchForm id="admin-reviews-filter" action="/admin/reviews">
        {shop && <input type="hidden" name="shop" value={shop} />}
      </SearchForm>
      <FilterPanel
        formId="admin-reviews-filter"
        activeCount={(status ? 1 : 0) + (shop ? 1 : 0)}
        clearHref="/admin/reviews"
        resetKey={`${status}|${shop}`}
        basic={
          <>
            <FilterGroup legend="狀態">
              {FILTERS.map((f) => (
                <FilterRadio key={f.label} form="admin-reviews-filter" name="status" value={f.status} checked={f.status === status} label={f.label} />
              ))}
            </FilterGroup>
            {shop && (
              <Link href={hrefWith("/admin/reviews", params, { shop: "", page: 1 })} className="inline-flex min-h-11 items-center underline">
                清除店家篩選
              </Link>
            )}
          </>
        }
      />
      {rows.length === 0 ? (
        <EmptyState title={COPY_ADMIN.empty.reviews} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {r.shop_id ? (
                  <Link href={hrefWith("/admin/reviews", params, { shop: r.shop_id, page: 1 })} className="font-medium underline">
                    {r.shops?.name ?? r.shop_name}
                  </Link>
                ) : (
                  <span className="font-medium">{r.shop_name}（站上沒有這家店）</span>
                )}
                <span>{REPORTED_ORIGINS[r.reported_origin as ReportedOrigin] ?? r.reported_origin}</span>
                <span className="text-text-muted">{fmt(r.created_at)}</span>
                {r.media_paths.length > 0 && <Badge>附 {r.media_paths.length} 個照片或影片</Badge>}
                {r.status !== "published" && <Badge tone="warning">{STATUS[r.status]}</Badge>}
              </div>
              <p className="whitespace-pre-wrap break-words">{r.body}</p>
              {r.status_reason && <p className="text-sm text-text-muted">原因：{r.status_reason}</p>}
              <div className="grid gap-2 sm:grid-cols-2">
                {r.status === "published" && <ActionForm fn="moderate" label="隱藏" hidden={{ targetId: r.id, action: "hide_review" }} />}
                {r.status !== "published" && <ActionForm fn="moderate" label="恢復公開" hidden={{ targetId: r.id, action: "unhide_review" }} />}
                {r.status !== "removed" && (
                  <ActionForm fn="moderate" label="移除" variant="danger" hidden={{ targetId: r.id, action: "remove_review" }} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} hrefFor={(p) => hrefWith("/admin/reviews", params, { page: p })} />
    </div>
  );
}
