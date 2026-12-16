import Link from "next/link";
import { SearchForm } from "@/components/sections/SearchForm";
import { FilterPanel, FilterText } from "@/components/sections/FilterPanel";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { requireAdmin } from "@/lib/auth/admin";
import { COPY_ADMIN } from "@/lib/copy-admin";
import { getShopDetail, listShops, type AdminShopTab } from "@/lib/data/admin";
import { LINK_KINDS, type LinkKind } from "@/lib/types";
import { ActionForm } from "../_components/ActionForm";
import { CopyTemplate } from "../_components/CopyTemplate";
import { Detail, ListWithDetail, Row, fmt, hrefWith } from "../_components/Detail";
import { ShopEditForm } from "../_components/EditForms";

export const metadata = { title: "店家" };

const TABS: { id: AdminShopTab; label: string }[] = [
  { id: "unconfirmed", label: "未確認" },
  { id: "confirmed", label: "已確認" },
  { id: "hidden", label: "被隱藏" },
];
const CONFIRMED_VIA: Record<string, string> = { admin: "已確認（管理員）", claim: "已確認（認領）", gov_data: "已確認（政府資料）" };
const STATUS: Record<string, string> = { published: "上架", hidden: "隱藏", rejected: "下架", pending: "暫存" };

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function AdminShops({ searchParams }: Props) {
  const sp = await searchParams;
  const tab = (TABS.find((t) => t.id === sp.tab)?.id ?? "unconfirmed") as AdminShopTab;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q ?? "").slice(0, 80);
  const params = { tab, page, q };
  const { supabase } = await requireAdmin();
  const [{ rows, totalPages }, detail] = await Promise.all([
    listShops(supabase, tab, page, q),
    sp.id && /^[0-9a-f-]{36}$/i.test(sp.id) ? getShopDetail(supabase, sp.id) : Promise.resolve(null),
  ]);

  const list = (
    <div className="flex flex-col gap-4">
      <SearchForm id="admin-shops-filter" action="/admin/shops">
        <input type="hidden" name="tab" value={tab} />
      </SearchForm>
      <FilterPanel
        formId="admin-shops-filter"
        activeCount={q ? 1 : 0}
        clearHref={`/admin/shops?tab=${tab}`}
        resetKey={`${tab}|${q}`}
        applyLabel="搜尋"
        basic={<FilterText form="admin-shops-filter" id="shop-q" name="q" label="店名" defaultValue={q} placeholder="搜尋店名" />}
      />
      {rows.length === 0 ? (
        <EmptyState title={COPY_ADMIN.empty.shops} />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={hrefWith("/admin/shops", params, { id: r.id })} className="flex flex-wrap items-center gap-2 px-3 py-2 hover:bg-surface-muted">
                <span className="font-medium">{r.name}</span>
                {r.county && <span className="text-sm text-text-muted">{r.county}</span>}
                {r.status !== "published" && <Badge tone="warning">{STATUS[r.status] ?? r.status}</Badge>}
                {r.openReports > 0 && <Badge tone="danger">檢舉 {r.openReports}</Badge>}
                <span className="ml-auto text-sm text-text-muted">
                  {r.creator?.display_name ?? "匯入"}・{fmt(r.created_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} hrefFor={(p) => hrefWith("/admin/shops", params, { page: p })} />
    </div>
  );

  let panel = null;
  if (detail) {
    const s = detail.shop as unknown as Record<string, string | null> & { id: string; slug: string; name: string; status: string };
    const hidden = { targetId: s.id };
    panel = (
      <Detail title={s.name} closeHref={hrefWith("/admin/shops", params, {})}>
        <dl className="flex flex-col gap-1">
          <Row label="狀態">{STATUS[s.status] ?? s.status}{s.status_reason ? `（${s.status_reason}）` : ""}</Row>
          <Row label="確認">{s.confirmed_via ? CONFIRMED_VIA[s.confirmed_via] : "未確認"}</Row>
          <Row label="新增者">{(detail.shop.creator as { display_name: string } | null)?.display_name ?? "匯入"}</Row>
          <Row label="統一編號">{s.tax_id ?? "—"}</Row>
          <Row label="店家頁">
            <Link href={`/shops/${s.slug}`} className="underline">/shops/{s.slug}</Link>
          </Row>
        </dl>
        {detail.duplicates.length > 0 && (
          <div className="rounded-md border border-warning bg-warning-surface p-2 text-sm">
            <p className="font-medium">疑似重複</p>
            <ul className="list-disc pl-5">
              {detail.duplicates.map((d) => (
                <li key={d.id}>
                  <Link href={hrefWith("/admin/shops", params, { id: d.id })} className="underline">{d.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-col gap-2">
          {s.confirmed_via ? (
            <ActionForm fn="moderate" label="取消確認" hidden={{ ...hidden, action: "unconfirm_shop" }} />
          ) : (
            <ActionForm fn="moderate" label="確認店家" variant="primary" hidden={{ ...hidden, action: "confirm_shop" }} />
          )}
          {s.status === "published" ? (
            <ActionForm fn="moderate" label="隱藏" variant="danger" hidden={{ ...hidden, action: "hide_shop" }} />
          ) : (
            <ActionForm fn="moderate" label="恢復上架" hidden={{ ...hidden, action: "unhide_shop" }} />
          )}
          <ShopEditForm v={s} />
          {Boolean(detail.shop.is_verified) && (
            <ActionForm fn="revoke" label="撤銷認領" variant="danger" hidden={{ shopId: s.id }} />
          )}
        </div>
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">社群與商店連結</h3>
          {detail.links.length === 0 && <p className="text-sm text-text-muted">沒有連結</p>}
          {detail.links.map((l) => (
            <div key={l.id} className="flex flex-col gap-1 border-t border-border pt-2 text-sm">
              <p>
                {LINK_KINDS[l.kind as LinkKind] ?? l.kind}：<span className="break-all">{l.url}</span>
                {l.source === "suggested" && <Badge tone="warning" className="ml-2">路人提供</Badge>}
              </p>
              {l.source === "suggested" && (
                <ActionForm fn="moderate" label="確認連結" hidden={{ targetId: l.id, action: "confirm_link" }} />
              )}
              <ActionForm fn="moderate" label="刪除連結" variant="danger" hidden={{ targetId: l.id, action: "remove_link" }} />
            </div>
          ))}
        </section>
        {s.status === "hidden" && (
          <CopyTemplate label={COPY_ADMIN.mail.toShopHidden.label} body={COPY_ADMIN.mail.toShopHidden.body.replace("{店名}", s.name)} />
        )}
      </Detail>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">店家</h1>
      <nav aria-label="分頁" className="flex gap-2">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={hrefWith("/admin/shops", {}, { tab: t.id })}
            aria-current={t.id === tab ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md border px-3 ${t.id === tab ? "border-primary bg-primary-surface font-semibold" : "border-border"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <ListWithDetail list={list} detail={panel} />
    </div>
  );
}
