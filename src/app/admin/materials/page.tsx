import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireAdmin } from "@/lib/auth/admin";
import { listOutsideMaterials } from "@/lib/data/materials";
import { Row } from "../_components/Detail";
import { MaterialActions } from "./MaterialActions";

export const metadata = { title: "原料來源" };

// 系統外供應商的原料來源（M13）：看證明後確認或退回
export default async function AdminMaterials() {
  const { supabase } = await requireAdmin();
  const rows = await listOutsideMaterials(supabase);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">原料來源（系統外供應商）</h1>
      {rows.length === 0 ? (
        <EmptyState title="沒有待確認的原料來源。" />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((m) => (
            <li key={m.id} className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <dl className="flex flex-col gap-1">
                <Row label="店家">{m.buyer ? <Link href={`/shops/${m.buyer.slug}`} className="underline">{m.buyer.name}</Link> : "—"}</Row>
                <Row label="類型">{m.kind === "material" ? "原料來自" : "製造商"}</Row>
                <Row label="內容">{m.product_label ? `${m.product_label}・` : ""}{m.material}</Row>
                <Row label="供應商">{m.supplier_name}</Row>
                <Row label="統一編號">{m.supplier_tax_id ?? "—"}</Row>
                <Row label="MIT 標章">{m.supplier_mit_cert_no ?? "—"}{m.supplier_mit_valid ? "（政府資料有效）" : ""}</Row>
                <Row label="證明">
                  {m.evidenceUrl ? <a href={m.evidenceUrl} target="_blank" rel="noopener noreferrer" className="underline">看證明（5 分鐘內有效）</a> : "沒附"}
                </Row>
              </dl>
              <MaterialActions id={m.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
