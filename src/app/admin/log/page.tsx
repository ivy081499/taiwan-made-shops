import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { requireAdmin } from "@/lib/auth/admin";
import { COPY_ADMIN } from "@/lib/copy-admin";
import { listLog } from "@/lib/data/admin";
import { fmt, hrefWith } from "../_components/Detail";

export const metadata = { title: "處理紀錄" };
type Props = { searchParams: Promise<Record<string, string | undefined>> };

const ACTION_LABELS: Record<string, string> = {
  approve_shop: "上架店家", reject_shop: "下架店家", hide_shop: "隱藏店家", unhide_shop: "恢復店家", edit_shop: "編輯店家",
  confirm_shop: "確認店家", unconfirm_shop: "取消確認", auto_hide_shop: "自動隱藏店家",
  hide_review: "隱藏評論", unhide_review: "恢復評論", remove_review: "下架評論", request_evidence: "要求補證據（舊）",
  hide_reply: "隱藏回覆", remove_reply: "下架回覆", ban_user: "停權", unban_user: "解除停權",
  hide_product: "隱藏商品", unhide_product: "恢復商品", edit_product: "編輯商品", confirm_link: "確認連結", remove_link: "刪除連結",
  reveal_email: "顯示檢舉人信箱", resolve_report: "改檢舉狀態", approve_claim: "通過認領", reject_claim: "退回認領",
};

// 處理紀錄：只能看（資料庫不給改、不給刪）
export default async function AdminLog({ searchParams }: Props) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { supabase } = await requireAdmin();
  const { rows, totalPages } = await listLog(supabase, page);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">處理紀錄</h1>
      {rows.length === 0 ? (
        <EmptyState title={COPY_ADMIN.empty.log} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-2">時間</th>
                <th className="p-2">操作者</th>
                <th className="p-2">動作</th>
                <th className="p-2">對象</th>
                <th className="p-2">說明</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border align-top">
                  <td className="whitespace-nowrap p-2">{fmt(r.created_at)}</td>
                  <td className="p-2">{r.actor?.display_name ?? "系統"}</td>
                  <td className="p-2">{ACTION_LABELS[r.action] ?? r.action}</td>
                  <td className="p-2 font-mono text-xs">{r.target_table}/{r.target_id.slice(0, 8)}</td>
                  <td className="whitespace-pre-wrap break-words p-2">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} totalPages={totalPages} hrefFor={(p) => hrefWith("/admin/log", {}, { page: p })} />
    </div>
  );
}
