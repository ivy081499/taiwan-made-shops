import { SearchForm } from "@/components/sections/SearchForm";
import { FilterPanel, FilterText } from "@/components/sections/FilterPanel";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { requireAdmin } from "@/lib/auth/admin";
import { COPY_ADMIN } from "@/lib/copy-admin";
import { listUsers } from "@/lib/data/admin";
import { ActionForm } from "../_components/ActionForm";
import { fmt, hrefWith } from "../_components/Detail";

export const metadata = { title: "會員" };
type Props = { searchParams: Promise<Record<string, string | undefined>> };
const ROLE: Record<string, string> = { user: "會員", shop: "店家", admin: "管理員" };

// 會員：暱稱、評論數、被檢舉次數；停權、解除停權。不顯示 Email。
export default async function AdminUsers({ searchParams }: Props) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q ?? "").slice(0, 30);
  const params = { page, q };
  const { supabase, userId } = await requireAdmin();
  const { rows, totalPages } = await listUsers(supabase, page, q);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">會員</h1>
      <SearchForm id="admin-users-filter" action="/admin/users" />
      <FilterPanel
        formId="admin-users-filter"
        activeCount={q ? 1 : 0}
        clearHref="/admin/users"
        resetKey={q}
        applyLabel="搜尋"
        basic={<FilterText form="admin-users-filter" id="u-q" name="q" label="暱稱" defaultValue={q} placeholder="搜尋暱稱" />}
      />
      {rows.length === 0 ? (
        <EmptyState title={COPY_ADMIN.empty.users} />
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((u) => (
            <li key={u.id} className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-start">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <span className="font-medium">{u.display_name}</span>
                <Badge>{ROLE[u.role] ?? u.role}</Badge>
                {u.is_banned && <Badge tone="danger">已停權</Badge>}
                <span className="text-sm text-text-muted">
                  建議店家 {u.shopCount}・加入 {fmt(u.created_at)}
                </span>
              </div>
              {u.id !== userId && (
                <div className="sm:w-64">
                  {u.is_banned ? (
                    <ActionForm fn="moderate" label="解除停權" hidden={{ targetId: u.id, action: "unban_user" }} />
                  ) : (
                    <ActionForm fn="moderate" label="停權" variant="danger" hidden={{ targetId: u.id, action: "ban_user" }} />
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} hrefFor={(p) => hrefWith("/admin/users", params, { page: p })} />
    </div>
  );
}
