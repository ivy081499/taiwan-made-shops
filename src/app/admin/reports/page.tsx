import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { requireAdmin } from "@/lib/auth/admin";
import { COPY_ADMIN } from "@/lib/copy-admin";
import { getReportDetail, listReports, type AdminReportRow } from "@/lib/data/admin";
import { REPORT_REASONS, REPORT_STATUSES, type ReportReason, type ReportStatus } from "@/lib/validation/report";
import { ActionForm } from "../_components/ActionForm";
import { CopyTemplate } from "../_components/CopyTemplate";
import { Detail, ListWithDetail, Row, fmt, hrefWith } from "../_components/Detail";
import { RevealEmail } from "../_components/RevealEmail";

export const metadata = { title: "檢舉" };
type Props = { searchParams: Promise<Record<string, string | undefined>> };

const target = (r: AdminReportRow) => (r.target_type === "shop" ? `店家「${r.shops?.name ?? "已刪除"}」` : "評論");

// 處理一則檢舉的按鈕（spec/05-auth-admin.md 狀態表）：先改對象（moderate），再改檢舉狀態（resolve_report）
function Actions({ r }: { r: AdminReportRow }) {
  const base = { reportId: r.id };
  if (r.target_type === "review" && r.review_id) {
    const t = { ...base, targetId: r.review_id };
    return (
      <>
        <ActionForm fn="moderate" label="先隱藏" hidden={{ ...t, action: "hide_review", reportStatus: "hidden_pending" }} />
        <ActionForm fn="moderate" label="要求補證據" dueDays hidden={{ ...t, action: "request_evidence", reportStatus: "awaiting_evidence" }} />
        <ActionForm fn="moderate" label="下架" variant="danger" hidden={{ ...t, action: "remove_review", reportStatus: "removed" }} />
        <ActionForm fn="moderate" label="保留（恢復公開）" hidden={{ ...t, action: "unhide_review", reportStatus: "kept" }} />
        <ActionForm fn="resolve" label="駁回" hidden={{ ...base, status: "rejected" }} />
      </>
    );
  }
  if (r.target_type === "shop" && r.shop_id) {
    const t = { ...base, targetId: r.shop_id };
    return (
      <>
        <ActionForm fn="moderate" label="先隱藏" hidden={{ ...t, action: "hide_shop", reportStatus: "hidden_pending" }} />
        <ActionForm fn="moderate" label="下架" variant="danger" hidden={{ ...t, action: "reject_shop", reportStatus: "removed" }} />
        <ActionForm fn="moderate" label="保留（恢復上架）" hidden={{ ...t, action: "unhide_shop", reportStatus: "kept" }} />
        <ActionForm fn="resolve" label="駁回" hidden={{ ...base, status: "rejected" }} />
      </>
    );
  }
  return <ActionForm fn="resolve" label="駁回" hidden={{ ...base, status: "rejected" }} />;
}

export default async function AdminReports({ searchParams }: Props) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const scope = sp.scope === "closed" ? "closed" : "open";
  const params = { page, scope: scope === "closed" ? "closed" : "" };
  const { supabase } = await requireAdmin();
  const [{ rows, totalPages }, detail] = await Promise.all([
    listReports(supabase, page, scope),
    sp.id && /^[0-9a-f-]{36}$/i.test(sp.id) ? getReportDetail(supabase, sp.id) : Promise.resolve(null),
  ]);
  const soon = Date.now() + 2 * 86400_000;

  const list = (
    <div className="flex flex-col gap-4">
      {rows.length === 0 ? (
        <EmptyState title={COPY_ADMIN.empty.reports} />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={hrefWith("/admin/reports", params, { id: r.id })} className="flex flex-wrap items-center gap-2 px-3 py-2 hover:bg-surface-muted">
                <span className="font-medium">{target(r)}</span>
                <span className="text-sm">{REPORT_REASONS[r.reason as ReportReason] ?? r.reason}</span>
                <Badge tone={r.status === "open" ? "danger" : "neutral"}>{REPORT_STATUSES[r.status as ReportStatus] ?? r.status}</Badge>
                <span className={`ml-auto text-sm ${scope === "open" && new Date(r.due_at).getTime() < soon ? "font-semibold text-danger" : "text-text-muted"}`}>
                  到期 {fmt(r.due_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} hrefFor={(p) => hrefWith("/admin/reports", params, { page: p })} />
    </div>
  );

  let panel = null;
  if (detail) {
    const r = detail.report;
    const t = target(r);
    const mail = COPY_ADMIN.mail;
    panel = (
      <Detail title={t} closeHref={hrefWith("/admin/reports", params, {})}>
        <dl className="flex flex-col gap-1">
          <Row label="理由">{REPORT_REASONS[r.reason as ReportReason] ?? r.reason}</Row>
          <Row label="狀態">{REPORT_STATUSES[r.status as ReportStatus] ?? r.status}</Row>
          <Row label="送出">{fmt(r.created_at)}</Row>
          <Row label="到期">{fmt(r.due_at)}</Row>
          <Row label="檢舉人">
            {r.reporter_id ? "登入會員" : (r.reporter_name ?? "未留姓名")}
            {r.reporter_is_shop_owner ? "（自稱店家經營者）" : ""}
          </Row>
          {r.target_type === "shop" && r.shops && (
            <Row label="店家頁">
              <Link href={`/shops/${r.shops.slug}`} className="underline">/shops/{r.shops.slug}</Link>
            </Row>
          )}
        </dl>
        {!r.reporter_id && <RevealEmail reportId={r.id} />}
        <section className="flex flex-col gap-1">
          <h3 className="font-semibold">說明</h3>
          <p className="whitespace-pre-wrap break-words text-sm">{r.details}</p>
        </section>
        {r.reviews && (
          <section className="flex flex-col gap-1">
            <h3 className="font-semibold">被檢舉的評論（{r.reviews.status === "published" ? "公開中" : "已隱藏"}）</h3>
            <p className="whitespace-pre-wrap break-words text-sm">{r.reviews.body}</p>
          </section>
        )}
        {detail.evidence.length > 0 && (
          <section className="flex flex-col gap-1">
            <h3 className="font-semibold">證據檔（連結 5 分鐘內有效）</h3>
            <ul className="list-disc pl-5 text-sm">
              {detail.evidence.map((e, i) => (
                <li key={e.path}>
                  {e.url ? (
                    <a href={e.url} target="_blank" rel="noopener noreferrer" className="underline">證據 {i + 1}</a>
                  ) : (
                    `證據 ${i + 1}（讀不到）`
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {r.resolution_note && <p className="text-sm text-text-muted">處理說明：{r.resolution_note}</p>}
        <div className="flex flex-col gap-2">
          <Actions r={r} />
        </div>
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">信件範本</h3>
          <CopyTemplate label={mail.toReporterReceived.label} body={mail.toReporterReceived.body.replace("{對象}", t).replace("{到期日}", fmt(r.due_at))} />
          <CopyTemplate label={mail.toReporterResult.label} body={mail.toReporterResult.body.replace("{對象}", t)} />
          {r.target_type === "review" && (
            <CopyTemplate
              label={mail.toAuthorEvidence.label}
              body={mail.toAuthorEvidence.body.replace("{理由}", REPORT_REASONS[r.reason as ReportReason] ?? r.reason)}
            />
          )}
        </section>
      </Detail>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">檢舉</h1>
      <nav aria-label="篩選" className="flex gap-2">
        {[
          { v: "", label: "未結（依到期日）" },
          { v: "closed", label: "已結案" },
        ].map((s) => (
          <Link
            key={s.label}
            href={hrefWith("/admin/reports", {}, { scope: s.v })}
            aria-current={params.scope === s.v ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md border px-3 ${params.scope === s.v ? "border-primary bg-primary-surface font-semibold" : "border-border"}`}
          >
            {s.label}
          </Link>
        ))}
      </nav>
      <ListWithDetail list={list} detail={panel} />
    </div>
  );
}
