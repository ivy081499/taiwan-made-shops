export const revalidate = 300;

import type { Metadata } from "next";
import Link from "next/link";
import { CategoryShortcuts } from "@/components/sections/CategoryShortcuts";
import { HomeHero } from "@/components/sections/HomeHero";
import { OriginLevelCards } from "@/components/sections/OriginLevelCards";
import { ShopGrid } from "@/components/sections/ShopGrid";
import { SuggestBanner } from "@/components/sections/SuggestBanner";
import { absoluteUrl } from "@/components/sections/seo";
import { EmptyState } from "@/components/ui/EmptyState";
import { COPY } from "@/lib/copy";
import { getDisplayCategories, subCategories } from "@/lib/data/categories";
import { getReviewCounts } from "@/lib/data/community-reviews";
import { searchShops } from "@/lib/data/shops";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: SITE_NAME },
  description: SITE_TAGLINE,
  alternates: { canonical: absoluteUrl("/") },
  openGraph: { title: SITE_NAME, description: SITE_TAGLINE, url: absoluteUrl("/"), siteName: SITE_NAME, locale: "zh_TW", type: "website" },
};

// TODO(主線補 copy key)：產地等級四卡的說明、建議店家橫幅、空狀態文字
const ORIGIN_ITEMS = [
  { level: "made_in_taiwan", body: "在台灣完全生產，或在台灣完成最後的實質轉型。原料可以進口。" },
  { level: "processed_in_taiwan", body: "在台灣加工、組裝或分裝，但還沒達到實質轉型。" },
  { level: "taiwan_brand", body: "品牌或設計在台灣，在國外工廠製造。" },
  { level: "not_taiwan", body: "原產地是其他國家。站上不收只有這一級的店。" },
] as const;

export default async function HomePage() {
  const [{ shops }, categories] = await Promise.all([searchShops({ sort: "newest" }), getDisplayCategories()]);
  const names = new Map(categories.map((c) => [c.slug, c.name]));
  const latest = shops.slice(0, 6);
  const reviewCounts = await getReviewCounts(latest.map((s) => s.id));

  // 區塊順序（版面 v1）：主視覺 → 類別捷徑 → 產地等級說明 → 最新上架 → 建議店家
  return (
    <div className="flex flex-col gap-section">
      <HomeHero title={COPY.home.heroTitle} lead={COPY.home.heroLead} />
      <CategoryShortcuts title={COPY.home.browseCategories} categories={subCategories(categories)} />
      <OriginLevelCards title={COPY.home.howItWorksTitle} items={ORIGIN_ITEMS} moreLabel="看判斷方式" />

      <section aria-labelledby="home-latest">
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 id="home-latest" className="font-heading text-2xl font-bold">
            {COPY.home.latestShops}
          </h2>
          <Link href="/search" className="inline-flex min-h-11 items-center text-sm text-primary-strong underline underline-offset-4">
            看全部店家
          </Link>
        </div>
        {latest.length ? (
          <ShopGrid shops={latest} categoryNames={names} reviewCounts={reviewCounts} />
        ) : (
          <EmptyState title="店家整理中，很快上線。" />
        )}
      </section>

      <SuggestBanner title="知道好的台灣製造店家？" cta="建議店家" href="/shops/new" />
    </div>
  );
}
