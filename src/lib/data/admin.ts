import "server-only";
import type { AuthClient } from "@/lib/auth/server";
import { ADMIN_PAGE_SIZE, ADMIN_SPIKE, REVIEW_BURST_PER_HOUR } from "@/lib/site";

// 管理後台讀資料（M10）。一律用管理員自己的登入 client，靠 RLS 的 is_admin() 讀到全部；不用 service role。

export const AUTO_HIDE_REASON = "多人檢舉，待管理員確認";
const OPEN_REPORT = ["open", "hidden_pending", "awaiting_evidence"];

type Count = { count: number | null; error: unknown };
const n = (r: Count) => r.count ?? 0;

function startOfTaipeiDay(now = new Date()) {
  const t = new Date(now.getTime() + 8 * 3600_000);
  t.setUTCHours(0, 0, 0, 0);
  return new Date(t.getTime() - 8 * 3600_000).toISOString();
}

export type BurstShop = { shopId: string; name: string; slug: string; count: number };

// 同一家店 1 小時內新評論超過門檻（spec/07-security.md「洗評、惡意負評」）
export async function getReviewBursts(sb: AuthClient): Promise<BurstShop[]> {
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { data } = await sb.from("community_reviews").select("shop_id, shops(name, slug)").not("shop_id", "is", null).gte("created_at", since).limit(2000);
  const by = new Map<string, BurstShop>();
  for (const r of (data ?? []) as unknown as { shop_id: string; shops: { name: string; slug: string } | null }[]) {
    const cur = by.get(r.shop_id) ?? { shopId: r.shop_id, name: r.shops?.name ?? "", slug: r.shops?.slug ?? "", count: 0 };
    cur.count++;
    by.set(r.shop_id, cur);
  }
  return [...by.values()].filter((b) => b.count > REVIEW_BURST_PER_HOUR).sort((a, b) => b.count - a.count);
}

export type Overview = {
  cards: { key: string; label: string; value: number; href: string; alert: boolean }[];
  today: { key: string; label: string; value: number; spike: boolean }[];
  autoHidden: { id: string; name: string; slug: string }[];
  bursts: BurstShop[];
};

export async function getOverview(sb: AuthClient): Promise<Overview> {
  const today = startOfTaipeiDay();
  const in2days = new Date(Date.now() + 2 * 86400_000).toISOString();
  const head = { count: "exact" as const, head: true };

  const [unconfirmed, autoHidden, openReports, dueSoon, todayReviews, todayReports, limited, bursts, claims, materials] =
    await Promise.all([
      sb.from("shops").select("id", head).eq("status", "published").is("confirmed_via", null),
      sb.from("shops").select("id, name, slug").eq("status", "hidden").eq("status_reason", AUTO_HIDE_REASON).limit(20),
      sb.from("reports").select("id", head).in("status", OPEN_REPORT),
      sb.from("reports").select("id", head).in("status", OPEN_REPORT).lte("due_at", in2days),
      sb.from("community_reviews").select("id", head).gte("created_at", today),
      sb.from("reports").select("id", head).gte("created_at", today),
      sb.from("rate_limit_hits").select("id", head).eq("blocked", true).gte("created_at", today),
      getReviewBursts(sb),
      sb.from("shop_claims").select("id", head).eq("status", "pending"),
      sb.from("material_sources").select("id", head).is("supplier_shop_id", null).eq("status", "pending"),
    ]);

  const hidden = (autoHidden.data ?? []) as { id: string; name: string; slug: string }[];
  const cards = [
    { key: "unconfirmed", label: "未確認店家", value: n(unconfirmed), href: "/admin/shops?tab=unconfirmed", alert: false },
    { key: "autoHidden", label: "被自動隱藏的店家", value: hidden.length, href: "/admin/shops?tab=hidden", alert: hidden.length > 0 },
    { key: "openReports", label: "未結檢舉", value: n(openReports), href: "/admin/reports", alert: false },
    { key: "dueSoon", label: "2 天內到期的檢舉", value: n(dueSoon), href: "/admin/reports", alert: n(dueSoon) > 0 },
    { key: "claims", label: "待審認領", value: n(claims), href: "/admin/claims", alert: false },
    { key: "materials", label: "待確認的原料來源", value: n(materials), href: "/admin/materials", alert: false },
    { key: "bursts", label: "評論暴增的店家", value: bursts.length, href: "/admin/reviews", alert: bursts.length > 0 },
  ];
  const today3 = [
    { key: "reviews", label: "今天評論數", value: n(todayReviews), limit: ADMIN_SPIKE.reviews },
    { key: "reports", label: "今天檢舉數", value: n(todayReports), limit: ADMIN_SPIKE.reports },
    { key: "limited", label: "今天被限速次數", value: n(limited), limit: ADMIN_SPIKE.rateLimited },
  ].map(({ limit, ...t }) => ({ ...t, spike: t.value > limit }));

  return { cards, today: today3, autoHidden: hidden, bursts };
}

const range = (page: number) => {
  const from = (Math.max(page, 1) - 1) * ADMIN_PAGE_SIZE;
  return [from, from + ADMIN_PAGE_SIZE - 1] as const;
};
const pages = (count: number | null) => Math.max(1, Math.ceil((count ?? 0) / ADMIN_PAGE_SIZE));

// ---- 店家 ----
export type AdminShopTab = "unconfirmed" | "confirmed" | "hidden";
export type AdminShopRow = {
  id: string;
  slug: string;
  name: string;
  county: string | null;
  status: string;
  status_reason: string | null;
  confirmed_via: string | null;
  tax_id: string | null;
  created_at: string;
  creator: { display_name: string } | null;
};
const SHOP_LIST = "id, slug, name, county, status, status_reason, confirmed_via, tax_id, created_at, creator:profiles!shops_created_by_fkey(display_name)";

export async function listShops(sb: AuthClient, tab: AdminShopTab, page: number, q = "") {
  let query = sb.from("shops").select(SHOP_LIST, { count: "exact" });
  if (tab === "hidden") query = query.in("status", ["hidden", "rejected", "pending"]);
  else query = query.eq("status", "published");
  if (tab === "unconfirmed") query = query.is("confirmed_via", null);
  if (tab === "confirmed") query = query.not("confirmed_via", "is", null);
  if (q) query = query.ilike("name", `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const [from, to] = range(page);
  const { data, count, error } = await query.order("created_at", { ascending: false }).range(from, to);
  if (error) throw error;
  const rows = (data ?? []) as unknown as AdminShopRow[];
  const reportCounts = await countOpenReports(sb, rows.map((r) => r.id));
  return { rows: rows.map((r) => ({ ...r, openReports: reportCounts.get(r.id) ?? 0 })), totalPages: pages(count) };
}

async function countOpenReports(sb: AuthClient, shopIds: string[]) {
  const out = new Map<string, number>();
  if (!shopIds.length) return out;
  const { data } = await sb.from("reports").select("shop_id").in("shop_id", shopIds).in("status", OPEN_REPORT);
  for (const r of (data ?? []) as { shop_id: string }[]) out.set(r.shop_id, (out.get(r.shop_id) ?? 0) + 1);
  return out;
}

export async function getShopDetail(sb: AuthClient, id: string) {
  const { data: shop } = await sb.from("shops").select(`*, creator:profiles!shops_created_by_fkey(display_name)`).eq("id", id).maybeSingle();
  if (!shop) return null;
  const s = shop as Record<string, unknown> & { name: string; tax_id: string | null };
  const [links, dupName, dupTax] = await Promise.all([
    sb.from("shop_links").select("id, kind, url, source, created_at").eq("shop_id", id).order("created_at"),
    sb.from("shops").select("id, slug, name").neq("id", id).ilike("name", s.name.replace(/[%_\\]/g, (c) => `\\${c}`)).limit(5),
    s.tax_id ? sb.from("shops").select("id, slug, name").neq("id", id).eq("tax_id", s.tax_id).limit(5) : Promise.resolve({ data: [] }),
  ]);
  const dups = new Map<string, { id: string; slug: string; name: string }>();
  for (const d of [...((dupName.data ?? []) as { id: string; slug: string; name: string }[]), ...((dupTax.data ?? []) as { id: string; slug: string; name: string }[])]) dups.set(d.id, d);
  return {
    shop: s,
    links: (links.data ?? []) as { id: string; kind: string; url: string; source: string; created_at: string }[],
    duplicates: [...dups.values()],
  };
}

// ---- 商品 ----
export async function listProducts(sb: AuthClient, page: number, q = "", status = "") {
  let query = sb.from("products").select("id, slug, name, category, status, status_reason, shops(name, slug)", { count: "exact" });
  if (status === "hidden") query = query.neq("status", "published");
  if (q) query = query.ilike("name", `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const [from, to] = range(page);
  const { data, count, error } = await query.order("created_at", { ascending: false }).range(from, to);
  if (error) throw error;
  return {
    rows: (data ?? []) as unknown as {
      id: string;
      slug: string;
      name: string;
      category: string;
      status: string;
      status_reason: string | null;
      shops: { name: string; slug: string } | null;
    }[],
    totalPages: pages(count),
  };
}

export async function getProductDetail(sb: AuthClient, id: string) {
  const { data } = await sb.from("products").select("*, shops(name, slug)").eq("id", id).maybeSingle();
  return data as (Record<string, unknown> & { name: string; status: string; shops: { name: string; slug: string } | null }) | null;
}

// ---- 評論（12/15 起是 community_reviews，沒有帳號與星等）----
export type ReviewFilter = { status?: string; shop?: string };
export async function listReviews(sb: AuthClient, page: number, f: ReviewFilter) {
  let query = sb
    .from("community_reviews")
    .select("id, shop_id, shop_name, category, reported_origin, body, media_paths, status, status_reason, created_at, shops(name, slug)", { count: "exact" });
  if (f.status) query = query.eq("status", f.status);
  if (f.shop) query = query.eq("shop_id", f.shop);
  const [from, to] = range(page);
  const { data, count, error } = await query.order("created_at", { ascending: false }).range(from, to);
  if (error) throw error;
  return { rows: (data ?? []) as unknown as AdminReviewRow[], totalPages: pages(count) };
}
export type AdminReviewRow = {
  id: string;
  shop_id: string | null;
  shop_name: string;
  category: string;
  reported_origin: string;
  body: string;
  media_paths: string[];
  status: string;
  status_reason: string | null;
  created_at: string;
  shops: { name: string; slug: string } | null;
};

// ---- 檢舉 ----
export type AdminReportRow = {
  id: string;
  target_type: "shop" | "review" | "reply";
  shop_id: string | null;
  review_id: string | null;
  reason: string;
  details: string;
  status: string;
  due_at: string;
  created_at: string;
  reporter_id: string | null;
  reporter_name: string | null;
  reporter_is_shop_owner: boolean;
  evidence_paths: string[];
  resolution_note: string | null;
  shops: { name: string; slug: string } | null;
  community_reviews: { body: string; status: string; shop_name: string } | null;
};
const REPORT_LIST =
  "id, target_type, shop_id, review_id, reason, details, status, due_at, created_at, reporter_id, reporter_name, reporter_is_shop_owner, evidence_paths, resolution_note, shops(name, slug), community_reviews(body, status, shop_name)";

export async function listReports(sb: AuthClient, page: number, scope: "open" | "closed") {
  let query = sb.from("reports").select(REPORT_LIST, { count: "exact" });
  query = scope === "open" ? query.in("status", OPEN_REPORT) : query.not("status", "in", `(${OPEN_REPORT.join(",")})`);
  const [from, to] = range(page);
  const { data, count, error } = await query.order("due_at", { ascending: scope === "open" }).range(from, to);
  if (error) throw error;
  return { rows: (data ?? []) as unknown as AdminReportRow[], totalPages: pages(count) };
}

export async function getReportDetail(sb: AuthClient, id: string) {
  const { data } = await sb.from("reports").select(REPORT_LIST).eq("id", id).maybeSingle();
  if (!data) return null;
  const r = data as unknown as AdminReportRow;
  // 證據檔用 5 分鐘簽名網址看（spec/07-security.md「上傳」）
  const evidence = await Promise.all(
    r.evidence_paths.map(async (p) => {
      const { data: signed } = await sb.storage.from("report-evidence").createSignedUrl(p, 300);
      return { path: p, url: signed?.signedUrl ?? null };
    }),
  );
  return { report: r, evidence };
}

// 檢舉人 Email：按「顯示聯絡信箱」才讀，並記一筆處理紀錄（spec/07-security.md「個資」）
export async function getReporterEmail(sb: AuthClient, reportId: string): Promise<string | null> {
  const { data } = await sb.from("reports").select("reporter_email").eq("id", reportId).maybeSingle();
  return (data as { reporter_email: string | null } | null)?.reporter_email ?? null;
}

// ---- 類別 ----
export async function listCategoriesWithUse(sb: AuthClient) {
  const [cats, shops] = await Promise.all([
    sb.from("categories").select("slug, name, parent_slug, sort, is_active").order("sort"),
    sb.from("shops").select("categories").limit(10000),
  ]);
  const use = new Map<string, number>();
  for (const s of (shops.data ?? []) as { categories: string[] }[]) for (const c of s.categories) use.set(c, (use.get(c) ?? 0) + 1);
  return ((cats.data ?? []) as { slug: string; name: string; parent_slug: string | null; sort: number; is_active: boolean }[]).map(
    (c) => ({ ...c, shopCount: use.get(c.slug) ?? 0 }),
  );
}

// ---- 會員 ----
export async function listUsers(sb: AuthClient, page: number, q = "") {
  let query = sb.from("profiles").select("id, display_name, role, is_banned, created_at", { count: "exact" });
  if (q) query = query.ilike("display_name", `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const [from, to] = range(page);
  const { data, count, error } = await query.order("created_at", { ascending: false }).range(from, to);
  if (error) throw error;
  const users = (data ?? []) as { id: string; display_name: string; role: string; is_banned: boolean; created_at: string }[];
  const ids = users.map((u) => u.id);
  // 建議的店家數（評論 12/15 起不綁帳號）
  const { data: made } = ids.length ? await sb.from("shops").select("created_by").in("created_by", ids) : { data: [] };
  const sc = new Map<string, number>();
  for (const r of (made ?? []) as { created_by: string }[]) sc.set(r.created_by, (sc.get(r.created_by) ?? 0) + 1);
  return {
    rows: users.map((u) => ({ ...u, shopCount: sc.get(u.id) ?? 0 })),
    totalPages: pages(count),
  };
}

// ---- 處理紀錄 ----
export async function listLog(sb: AuthClient, page: number) {
  const [from, to] = range(page);
  const { data, count, error } = await sb
    .from("moderation_actions")
    .select("id, action, target_table, target_id, report_id, note, created_at, actor:profiles!moderation_actions_actor_id_fkey(display_name)", { count: "exact" })
    .order("id", { ascending: false })
    .range(from, to);
  if (error) throw error;
  return {
    rows: (data ?? []) as unknown as {
      id: number;
      action: string;
      target_table: string;
      target_id: string;
      report_id: string | null;
      note: string | null;
      created_at: string;
      actor: { display_name: string } | null;
    }[],
    totalPages: pages(count),
  };
}

// ---- 網站建議（12/16，0007 site_feedback；RLS 只給管理員） ----
export type FeedbackTab = "new" | "done";
export type AdminFeedbackRow = {
  id: string;
  body: string;
  page_path: string | null;
  contact_email: string | null;
  media_paths: string[];
  user_agent: string | null;
  status: FeedbackTab;
  created_at: string;
};
const FEEDBACK_LIST = "id, body, page_path, contact_email, media_paths, user_agent, status, created_at";

export async function listFeedback(sb: AuthClient, tab: FeedbackTab, page: number) {
  const [from, to] = range(page);
  const { data, count, error } = await sb
    .from("site_feedback")
    .select(FEEDBACK_LIST, { count: "exact" })
    .eq("status", tab)
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;
  return { rows: (data ?? []) as AdminFeedbackRow[], totalPages: pages(count) };
}

// 附件用 5 分鐘簽名網址看（私人桶 feedback-media）
export async function getFeedbackDetail(sb: AuthClient, id: string) {
  const { data } = await sb.from("site_feedback").select(FEEDBACK_LIST).eq("id", id).maybeSingle();
  if (!data) return null;
  const f = data as AdminFeedbackRow;
  const media = await Promise.all(
    f.media_paths.map(async (p) => {
      const { data: signed } = await sb.storage.from("feedback-media").createSignedUrl(p, 300);
      return { path: p, url: signed?.signedUrl ?? null, kind: /\.(mp4|webm|mov)$/i.test(p) ? ("video" as const) : ("image" as const) };
    }),
  );
  return { feedback: f, media };
}
