import "server-only";
import type { AuthClient } from "@/lib/auth/server";
import { createAnonClient } from "@/lib/supabase/server";

// 原料與製造來源讀取（M13）。公開頁只看得到已確認、兩邊都上架的（RLS）。

export type MaterialRow = {
  id: string;
  shop_id: string;
  kind: "material" | "product";
  product_label: string | null;
  material: string;
  supplier_shop_id: string | null;
  supplier_name: string | null;
  supplier_tax_id: string | null;
  supplier_mit_cert_no: string | null;
  evidence_path: string | null;
  status: "pending" | "confirmed" | "rejected";
  response_note: string | null;
  supplier_mit_valid: boolean;
  supplier: { name: string; slug: string } | null;
  buyer: { name: string; slug: string } | null;
};

const COLS =
  "id, shop_id, kind, product_label, material, supplier_shop_id, supplier_name, supplier_tax_id, supplier_mit_cert_no, evidence_path, status, response_note, supplier_mit_valid, supplier:shops!material_sources_supplier_shop_id_fkey(name, slug), buyer:shops!material_sources_shop_id_fkey(name, slug)";

// 店家頁：「原料來自／製造商」（這家店用了誰的）與「供應給」（誰用了這家的）
export async function getPublicMaterials(shopId: string) {
  const sb = createAnonClient();
  if (!sb) return { uses: [] as MaterialRow[], supplies: [] as MaterialRow[] };
  // 資料表到 M13（0004）才建，還沒建時讀不到就當沒有
  const [uses, supplies] = await Promise.all([
    sb.from("material_sources").select(COLS).eq("shop_id", shopId).eq("status", "confirmed").limit(50),
    sb.from("material_sources").select(COLS).eq("supplier_shop_id", shopId).eq("status", "confirmed").limit(50),
  ]);
  return { uses: (uses.data ?? []) as unknown as MaterialRow[], supplies: (supplies.data ?? []) as unknown as MaterialRow[] };
}

export async function getDashboardMaterials(sb: AuthClient, shopId: string) {
  const [mine, incoming] = await Promise.all([
    sb.from("material_sources").select(COLS).eq("shop_id", shopId).order("created_at"),
    sb.from("material_sources").select(COLS).eq("supplier_shop_id", shopId).eq("status", "pending").order("created_at"),
  ]);
  return { mine: (mine.data ?? []) as unknown as MaterialRow[], incoming: (incoming.data ?? []) as unknown as MaterialRow[] };
}

// 管理員：系統外供應商待確認
export async function listOutsideMaterials(sb: AuthClient) {
  const { data } = await sb.from("material_sources").select(COLS).is("supplier_shop_id", null).eq("status", "pending").order("created_at").limit(100);
  const rows = (data ?? []) as unknown as MaterialRow[];
  return Promise.all(
    rows.map(async (r) => {
      if (!r.evidence_path) return { ...r, evidenceUrl: null };
      const { data: s } = await sb.storage.from("material-evidence").createSignedUrl(r.evidence_path, 300);
      return { ...r, evidenceUrl: s?.signedUrl ?? null };
    }),
  );
}
