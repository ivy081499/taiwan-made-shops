import type { Metadata } from "next";
import { OriginBadge } from "@/components/ui/OriginBadge";
import { COPY_COMMUNITY_REVIEW } from "@/lib/copy-community-review";
import { getCategories, subCategories } from "@/lib/data/categories";
import { getShopBySlug } from "@/lib/data/shops";
import { CommunityReviewForm } from "./CommunityReviewForm";

const C = COPY_COMMUNITY_REVIEW;
export const metadata: Metadata = { title: C.pageTitle, robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// 寫評論（12/15 起不用登入）：帶 ?shop=slug 時店名帶入並鎖定
export default async function NewReviewPage({ searchParams }: Props) {
  const sp = await searchParams;
  const slug = (Array.isArray(sp.shop) ? sp.shop[0] : sp.shop) ?? "";
  const [shop, categories] = await Promise.all([
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ? getShopBySlug(slug) : Promise.resolve(null),
    getCategories(),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{C.pageTitle}</h1>
        <p className="text-text-muted">{C.pageLead}</p>
      </div>
      {shop && (
        <div className="flex flex-wrap items-center gap-2 border-l-4 border-primary bg-surface px-4 py-3">
          <span className="text-sm text-text-muted">{C.shopLocked}</span>
          <span className="font-heading text-lg font-bold">{shop.name}</span>
          {shop.origin_levels.map((o) => (
            <OriginBadge key={o} level={o} />
          ))}
        </div>
      )}
      <CommunityReviewForm
        shop={shop ? { slug: shop.slug, name: shop.name } : null}
        categories={subCategories(categories).map((c) => ({ value: c.slug, label: c.name }))}
      />
    </div>
  );
}
