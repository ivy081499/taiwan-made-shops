import Link from "next/link";
import { SearchForm } from "@/components/sections/SearchForm";
import { FilterPanel, FilterText } from "@/components/sections/FilterPanel";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { requireAdmin } from "@/lib/auth/admin";
import { COPY_ADMIN } from "@/lib/copy-admin";
import { getProductDetail, listProducts } from "@/lib/data/admin";
import { ActionForm } from "../_components/ActionForm";
import { Detail, ListWithDetail, Row, hrefWith } from "../_components/Detail";
import { ProductEditForm } from "../_components/EditForms";

export const metadata = { title: "商品" };
type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function AdminProducts({ searchParams }: Props) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q ?? "").slice(0, 80);
  const status = sp.status === "hidden" ? "hidden" : "";
  const params = { page, q, status };
  const { supabase } = await requireAdmin();
  const [{ rows, totalPages }, detail] = await Promise.all([
    listProducts(supabase, page, q, status),
    sp.id && /^[0-9a-f-]{36}$/i.test(sp.id) ? getProductDetail(supabase, sp.id) : Promise.resolve(null),
  ]);

  const list = (
    <div className="flex flex-col gap-4">
      <SearchForm id="admin-products-filter" action="/admin/products" />
      <FilterPanel
        formId="admin-products-filter"
        activeCount={(q ? 1 : 0) + (status ? 1 : 0)}
        clearHref="/admin/products"
        resetKey={`${q}|${status}`}
        applyLabel="搜尋"
        basic={
          <>
            <FilterText form="admin-products-filter" id="p-q" name="q" label="商品名稱" defaultValue={q} placeholder="搜尋商品名稱" />
            <label className="flex min-h-11 items-center gap-2">
              <input form="admin-products-filter" type="checkbox" name="status" value="hidden" defaultChecked={status === "hidden"} className="size-5 accent-primary" />
              只看被隱藏的
            </label>
          </>
        }
      />
      {rows.length === 0 ? (
        <EmptyState title={COPY_ADMIN.empty.products} />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={hrefWith("/admin/products", params, { id: r.id })} className="flex flex-wrap items-center gap-2 px-3 py-2 hover:bg-surface-muted">
                <span className="font-medium">{r.name}</span>
                {r.status !== "published" && <Badge tone="warning">隱藏</Badge>}
                <span className="ml-auto text-sm text-text-muted">{r.shops?.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} hrefFor={(p) => hrefWith("/admin/products", params, { page: p })} />
    </div>
  );

  const p = detail as (Record<string, string | null> & { id: string; slug: string; name: string; status: string }) | null;
  const panel = p && (
    <Detail title={p.name} closeHref={hrefWith("/admin/products", params, {})}>
      <dl className="flex flex-col gap-1">
        <Row label="狀態">{p.status === "published" ? "上架" : `隱藏${p.status_reason ? `（${p.status_reason}）` : ""}`}</Row>
        <Row label="所屬店家">{detail?.shops?.name ?? "—"}</Row>
        <Row label="商品頁">
          <Link href={`/products/${p.slug}`} className="underline">/products/{p.slug}</Link>
        </Row>
      </dl>
      {p.status === "published" ? (
        <ActionForm fn="moderate" label="隱藏" variant="danger" hidden={{ targetId: p.id, action: "hide_product" }} />
      ) : (
        <ActionForm fn="moderate" label="恢復上架" hidden={{ targetId: p.id, action: "unhide_product" }} />
      )}
      <ProductEditForm v={p} />
    </Detail>
  );

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">商品</h1>
      <ListWithDetail list={list} detail={panel} />
    </div>
  );
}
