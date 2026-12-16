import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/server";
import { COPY_REPORT } from "@/lib/copy-report";
import { getProductBySlug } from "@/lib/data/products";
import { getReviewShopId } from "@/lib/data/community-reviews";
import { getPublishedShopsByIds, getShopBySlug } from "@/lib/data/shops";
import { hasSupabase } from "@/lib/supabase/env";
import { buttonClass } from "@/components/ui/Button";
import { ReportForm, type ReportTarget } from "./ReportForm";

export const metadata: Metadata = { title: COPY_REPORT.title, robots: { index: false } };
// 要看登入狀態與網址參數
export const dynamic = "force-dynamic";

const C = COPY_REPORT;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function resolveTarget(sp: Record<string, string | string[] | undefined>): Promise<ReportTarget | null> {
  const review = first(sp.review);
  if (UUID.test(review)) {
    const shopId = await getReviewShopId(review);
    const shop = shopId ? (await getPublishedShopsByIds([shopId])).get(shopId) : undefined;
    return { type: "review", reviewId: review, shopSlug: shop?.slug ?? null, label: C.targetReview };
  }
  const shop = await getShopBySlug(first(sp.shop));
  if (!shop) return null;
  const product = first(sp.product) ? await getProductBySlug(first(sp.product)) : null;
  if (product && product.shop_id === shop.id) {
    return { type: "shop", shopSlug: shop.slug, productSlug: product.slug, label: C.targetProduct(product.name, shop.name) };
  }
  return { type: "shop", shopSlug: shop.slug, label: C.targetShop(shop.name) };
}

function contactHref(subject: string) {
  const email = process.env.ADMIN_CONTACT_EMAIL?.trim();
  if (!email || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return null;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

// 檢舉與更正（M10）：對象從網址帶入；沒對象或沒接資料庫時只顯示說明與寄信按鈕
export default async function ReportPage({ searchParams }: Props) {
  const sp = await searchParams;
  const target = await resolveTarget(sp);
  const session = hasSupabase ? await getSessionUser() : null;
  const mail = contactHref(target ? `檢舉：${target.label}` : C.title);

  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{C.title}</h1>
        <p className="text-text-muted">{C.lead}</p>
      </div>
      {target && hasSupabase ? (
        <ReportForm target={target} signedIn={Boolean(session)} />
      ) : (
        <p>{C.noTarget}</p>
      )}
      {mail && (
        <p className="flex flex-wrap items-center gap-3 text-text-muted">
          {C.mailLead}
          <a href={mail} className={buttonClass("secondary", "sm")}>
            {C.mailButton}
          </a>
        </p>
      )}
    </div>
  );
}
