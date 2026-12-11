import "server-only";
import type { User } from "@supabase/supabase-js";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/auth/legal";
import type { AuthClient } from "@/lib/auth/server";
import type { MyProfile, MyReview, MySuggestedShop } from "@/lib/types";

// /me、/onboarding 的資料讀取。一律用「帶登入 cookie」的 client（RLS 只給本人），
// 並且每個查詢都再加 user_id／created_by 條件，不靠 RLS 單獨把關。

const PROFILE_COLUMNS = "id, display_name, avatar_url, role, is_banned, onboarded_at, created_at";

export async function getMyProfile(supabase: AuthClient, userId: string): Promise<MyProfile | null> {
  const { data, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).maybeSingle();
  if (error) throw new Error(`讀取會員資料失敗：${error.message}`);
  return (data as MyProfile | null) ?? null;
}

// 有沒有同意「目前版本」的條款與隱私權政策（spec/05-auth-admin.md 實作規則 4）
export async function hasAcceptedCurrentTerms(supabase: AuthClient, userId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from("terms_acceptances")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("terms_version", TERMS_VERSION)
    .eq("privacy_version", PRIVACY_VERSION);
  if (error) throw new Error(`讀取同意紀錄失敗：${error.message}`);
  return (count ?? 0) > 0;
}

// 要不要去 /onboarding：還沒設定過，或條款改版後還沒重新同意
export async function needsOnboarding(supabase: AuthClient, userId: string): Promise<boolean> {
  const profile = await getMyProfile(supabase, userId);
  if (!profile?.onboarded_at) return true;
  return !(await hasAcceptedCurrentTerms(supabase, userId));
}

type ReviewRow = Omit<MyReview, "shop"> & { shops: { slug: string; name: string } | null };

export async function getMyReviews(supabase: AuthClient, userId: string): Promise<MyReview[]> {
  const { data, error } = await supabase
    .from("reviews")
    .select("id, quality_score, status, status_reason, evidence_due_at, created_at, shops(slug, name)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`讀取我的評論失敗：${error.message}`);
  return ((data ?? []) as unknown as ReviewRow[]).map(({ shops, ...r }) => ({ ...r, shop: shops }));
}

export async function getMySuggestedShops(supabase: AuthClient, userId: string): Promise<MySuggestedShop[]> {
  const { data, error } = await supabase
    .from("shops")
    .select("id, slug, name, status, status_reason, confirmed_via, created_at")
    .eq("created_by", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`讀取我建議的店家失敗：${error.message}`);
  return (data ?? []) as MySuggestedShop[];
}

// 「下載我的資料」：個人資料、同意紀錄、評論（含照片影片紀錄）、新增的店家、我送出的檢舉（spec/07-security.md「個資」）
export async function exportMyData(supabase: AuthClient, user: User) {
  const [profile, terms, reviews, media, shops, reports] = await Promise.all([
    supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", user.id).maybeSingle(),
    supabase
      .from("terms_acceptances")
      .select("terms_version, privacy_version, accepted_at")
      .eq("user_id", user.id),
    supabase
      .from("reviews")
      .select(
        "id, shop_id, product_id, quality_score, reported_origin, body, purchase_note, conflict_of_interest, status, status_reason, evidence_due_at, edited_at, created_at, updated_at",
      )
      .eq("user_id", user.id),
    supabase
      .from("review_media")
      .select("review_id, bucket, storage_path, media_type, kind, created_at")
      .eq("user_id", user.id),
    supabase
      .from("shops")
      .select("id, slug, name, status, status_reason, confirmed_via, created_at")
      .eq("created_by", user.id),
    supabase
      .from("reports")
      .select("id, target_type, shop_id, review_id, reason, details, status, created_at")
      .eq("reporter_id", user.id),
  ]);
  const failed = [profile, terms, reviews, media, shops, reports].find((r) => r.error);
  if (failed?.error) throw new Error(`匯出資料失敗：${failed.error.message}`);

  return {
    exported_at: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email ?? null,
      login_providers: user.app_metadata?.providers ?? [user.app_metadata?.provider].filter(Boolean),
      created_at: user.created_at,
    },
    profile: profile.data,
    terms_acceptances: terms.data ?? [],
    reviews: reviews.data ?? [],
    review_media: media.data ?? [],
    suggested_shops: shops.data ?? [],
    reports: reports.data ?? [],
  };
}
