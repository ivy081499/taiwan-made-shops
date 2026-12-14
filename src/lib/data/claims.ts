import "server-only";
import type { AuthClient } from "@/lib/auth/server";

// 認領與店家後台讀取（M11）

export type MyClaim = {
  id: string;
  method: "documents" | "social_post";
  status: "pending" | "approved" | "rejected";
  verify_code: string | null;
  code_expires_at: string | null;
  code_used_at: string | null;
  verify_link_id: string | null;
  found_url: string | null;
  review_note: string | null;
  created_at: string;
};

export async function isShopVerified(sb: AuthClient, shopId: string): Promise<boolean> {
  const { data } = await sb.from("shops").select("is_verified").eq("id", shopId).maybeSingle();
  return (data as { is_verified: boolean } | null)?.is_verified === true;
}

// 本人最近一筆認領（會員看得到自己的申請，RLS）
export async function getMyClaim(sb: AuthClient, userId: string, shopId: string): Promise<MyClaim | null> {
  const { data } = await sb
    .from("shop_claims")
    .select("id, method, status, verify_code, code_expires_at, code_used_at, verify_link_id, found_url, review_note, created_at")
    .eq("shop_id", shopId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as MyClaim | null) ?? null;
}

// 我認領通過的店（店家後台）
export async function getOwnedShops(sb: AuthClient, userId: string) {
  const { data } = await sb
    .from("shops")
    .select("id, slug, name, status")
    .eq("verified_owner_id", userId)
    .eq("is_verified", true)
    .order("name");
  return (data ?? []) as { id: string; slug: string; name: string; status: string }[];
}

// ---- 管理員 ----
export type AdminClaim = MyClaim & {
  shop_id: string;
  contact_name: string;
  contact_email: string;
  proof_paths: string[];
  proof_note: string | null;
  found_text: string | null;
  found_at: string | null;
  shops: { name: string; slug: string; tax_id: string | null } | null;
  shop_links: { kind: string; url: string } | null;
};

export async function listClaims(sb: AuthClient, status: "pending" | "done") {
  let q = sb
    .from("shop_claims")
    .select(
      "id, method, status, verify_code, code_expires_at, code_used_at, verify_link_id, found_url, found_text, found_at, review_note, created_at, shop_id, contact_name, contact_email, proof_paths, proof_note, shops(name, slug, tax_id), shop_links(kind, url)",
    );
  q = status === "pending" ? q.eq("status", "pending") : q.neq("status", "pending");
  const { data, error } = await q.order("created_at", { ascending: status === "pending" }).limit(100);
  if (error) throw error;
  return (data ?? []) as unknown as AdminClaim[];
}

export async function signedProofs(sb: AuthClient, paths: string[]) {
  return Promise.all(
    paths.map(async (p) => {
      const { data } = await sb.storage.from("claim-docs").createSignedUrl(p, 300);
      return { path: p, url: data?.signedUrl ?? null };
    }),
  );
}
