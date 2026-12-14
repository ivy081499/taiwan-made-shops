import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireAdmin } from "@/lib/auth/admin";
import { listClaims, signedProofs } from "@/lib/data/claims";
import { LINK_KINDS, type LinkKind } from "@/lib/types";
import { ActionForm } from "../_components/ActionForm";
import { Row, fmt } from "../_components/Detail";

export const metadata = { title: "認領" };
type Props = { searchParams: Promise<Record<string, string | undefined>> };
const STATUS: Record<string, string> = { pending: "待審", approved: "已通過", rejected: "已退回" };

// 認領申請：看文件或社群驗證碼找到的內容，review_claim() 通過或退回
export default async function AdminClaims({ searchParams }: Props) {
  const sp = await searchParams;
  const scope = sp.scope === "done" ? "done" : "pending";
  const { supabase } = await requireAdmin();
  const claims = await listClaims(supabase, scope);
  const withProofs = await Promise.all(claims.map(async (c) => ({ c, proofs: await signedProofs(supabase, c.proof_paths) })));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">認領</h1>
      <nav aria-label="篩選" className="flex gap-2">
        {[
          { v: "pending", label: "待審" },
          { v: "done", label: "已處理" },
        ].map((s) => (
          <Link
            key={s.v}
            href={s.v === "pending" ? "/admin/claims" : "/admin/claims?scope=done"}
            aria-current={scope === s.v ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md border px-3 ${scope === s.v ? "border-primary bg-primary-surface font-semibold" : "border-border"}`}
          >
            {s.label}
          </Link>
        ))}
      </nav>
      {withProofs.length === 0 ? (
        <EmptyState title="沒有認領申請。" />
      ) : (
        <ul className="flex flex-col gap-4">
          {withProofs.map(({ c, proofs }) => (
            <li key={c.id} className="flex flex-col gap-3 rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/shops/${c.shops?.slug}`} className="font-semibold underline">{c.shops?.name}</Link>
                <Badge>{c.method === "documents" ? "文件" : "社群驗證碼"}</Badge>
                <Badge tone={c.status === "pending" ? "warning" : "neutral"}>{STATUS[c.status]}</Badge>
              </div>
              <dl className="flex flex-col gap-1">
                <Row label="申請時間">{fmt(c.created_at)}</Row>
                <Row label="聯絡人">{c.contact_name}（{c.contact_email}）</Row>
                <Row label="店家統編">{c.shops?.tax_id ?? "—"}</Row>
                {c.method === "social_post" && (
                  <>
                    <Row label="帳號">{c.shop_links ? `${LINK_KINDS[c.shop_links.kind as LinkKind] ?? c.shop_links.kind}：${c.shop_links.url}` : "—"}</Row>
                    <Row label="驗證碼">{c.verify_code}</Row>
                    <Row label="貼文網址">{c.found_url ? <span className="break-all">{c.found_url}</span> : "還沒貼"}</Row>
                    <Row label="抓到的內容">{c.found_text ? <span className="whitespace-pre-wrap">{c.found_text}</span> : "沒抓到（看截圖人工比對）"}</Row>
                  </>
                )}
                {c.proof_note && <Row label="補充說明">{c.proof_note}</Row>}
                {c.review_note && <Row label="審核說明">{c.review_note}</Row>}
              </dl>
              {proofs.length > 0 && (
                <ul className="list-disc pl-5 text-sm">
                  {proofs.map((p, i) => (
                    <li key={p.path}>
                      {p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer" className="underline">{c.method === "documents" ? "證明檔" : "截圖"} {i + 1}（5 分鐘內有效）</a> : `檔案 ${i + 1}（讀不到）`}
                    </li>
                  ))}
                </ul>
              )}
              {c.status === "pending" && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <ActionForm fn="claim" label="通過" variant="primary" hidden={{ claimId: c.id, decision: "approve" }} />
                  <ActionForm fn="claim" label="退回" variant="danger" hidden={{ claimId: c.id, decision: "reject" }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
