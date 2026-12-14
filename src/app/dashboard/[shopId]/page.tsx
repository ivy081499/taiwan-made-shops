import type { Metadata } from "next";
import Link from "next/link";
import { REPORTED_ORIGINS, type ReportedOrigin } from "@/lib/validation/community-review";
import { notFound, redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { loginPath } from "@/lib/auth/routes";
import { getSessionUser } from "@/lib/auth/server";
import { getCategories, subCategories } from "@/lib/data/categories";
import { getDashboardMaterials } from "@/lib/data/materials";
import { MaterialsSection } from "./Materials";
import { LinksSection, ProductsSection, ReplyForm, ShopInfoForm } from "./Sections";

export const metadata: Metadata = { title: "店家後台", robots: { index: false } };
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ shopId: string }> };

// 店家後台 /dashboard/[shopId]：店家資料、社群與商店連結、商品、評論與回覆、預覽店家頁
export default async function ShopDashboard({ params }: Props) {
  const { shopId } = await params;
  const session = await getSessionUser();
  if (!session) redirect(loginPath(`/dashboard/${shopId}`));
  const sb = session.supabase;
  if (!/^[0-9a-f-]{36}$/i.test(shopId)) notFound();
  const { data: isOwner } = await sb.rpc("is_shop_owner", { p_shop_id: shopId });
  if (isOwner !== true) notFound();

  const [shopRes, linksRes, productsRes, reviewsRes, repliesRes, categories, materials] = await Promise.all([
    sb.from("shops").select("*").eq("id", shopId).single(),
    sb.from("shop_links").select("id, kind, url, source").eq("shop_id", shopId).order("created_at"),
    sb.from("products").select("id, name, category, origin_level, brand, model, description, product_url, price_twd, origin_note, status").eq("shop_id", shopId).order("created_at"),
    sb.from("community_reviews").select("id, reported_origin, body, created_at").eq("shop_id", shopId).eq("status", "published").order("created_at", { ascending: false }).limit(100),
    sb.from("shop_replies").select("id, review_id, body").eq("shop_id", shopId),
    getCategories(),
    getDashboardMaterials(sb, shopId),
  ]);
  const shop = shopRes.data as Record<string, string | null> & { id: string; slug: string; name: string };
  if (!shop) notFound();
  const replies = new Map(((repliesRes.data ?? []) as { id: string; review_id: string; body: string }[]).map((r) => [r.review_id, r]));
  const reviews = (reviewsRes.data ?? []) as { id: string; reported_origin: ReportedOrigin; body: string; created_at: string }[];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{shop.name}｜店家後台</h1>
        <Link href={`/shops/${shop.slug}`} className={buttonClass("secondary", "sm")}>預覽店家頁</Link>
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">店家資料</h2>
        <ShopInfoForm shop={shop} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">社群與商店連結</h2>
        <LinksSection shopId={shopId} links={(linksRes.data ?? []) as never} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">商品</h2>
        <ProductsSection
          shopId={shopId}
          products={(productsRes.data ?? []) as never}
          categories={subCategories(categories).map((c) => ({ value: c.slug, label: c.name }))}
        />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">原料與製造來源</h2>
        <MaterialsSection shopId={shopId} mine={materials.mine} incoming={materials.incoming} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">評論與回覆</h2>
        {reviews.length === 0 && <p className="text-text-muted">還沒有評論。</p>}
        <ul className="flex flex-col gap-4">
          {reviews.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 rounded-md border border-border p-3">
              <p className="text-sm text-text-muted">回報買到的是：{REPORTED_ORIGINS[r.reported_origin]}</p>
              <p className="whitespace-pre-wrap break-words">{r.body}</p>
              <ReplyForm shopId={shopId} reviewId={r.id} reply={replies.get(r.id) ?? null} />
              <Link href={`/report?review=${r.id}`} className="inline-flex min-h-11 items-center text-sm underline">檢舉這則評論</Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
