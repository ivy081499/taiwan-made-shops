import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Breadcrumbs } from "@/components/sections/Breadcrumbs";
import { JsonLd } from "@/components/sections/JsonLd";
import { OriginInfoCard } from "@/components/sections/OriginInfoCard";
import { ReportLink } from "@/components/sections/PageFooterNote";
import { ReviewSection } from "@/components/sections/ReviewSection";
import { ShopMaterials } from "@/components/sections/ShopMaterials";
import { getPublicMaterials } from "@/lib/data/materials";
import { ProductGrid } from "@/components/sections/ProductCard";
import { ShopProducts } from "@/components/sections/ProductSections";
import { ShopActions } from "@/components/sections/ShopActions";
import { ShopAddress } from "@/components/sections/ShopAddress";
import { ShopDescription } from "@/components/sections/ShopDescription";
import { ShopHeader } from "@/components/sections/ShopHeader";
import { ShopLinks } from "@/components/sections/ShopLinks";
import { searchHref } from "@/components/sections/search-url";
import { absoluteUrl, googleMapsHref, shopJsonLd, summarize } from "@/components/sections/seo";
import { COPY } from "@/lib/copy";
import { getCategories } from "@/lib/data/categories";
import { getProductsByShop } from "@/lib/data/products";
import { getShopCommunityReviews, getShopReviewStats } from "@/lib/data/community-reviews";
import { getCertificationsByShop, getPublicShopLinks, isCertValid } from "@/lib/data/shop-details";
import { getShopBySlug } from "@/lib/data/shops";
import { SITE_NAME } from "@/lib/site";
import { ORIGIN_LEVELS } from "@/lib/types";
import { safeExternalHref } from "@/lib/validation/url";

export const revalidate = 300;
// 不預先產生；第一次有人看時產生並快取 300 秒（ISR）
export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

const loadShop = cache((slug: string) => getShopBySlug(slug));
const PRODUCTS_SHOWN = 6;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const shop = await loadShop(slug);
  if (!shop) return { title: COPY.shop.notFound, robots: { index: false } };
  const url = absoluteUrl(`/shops/${shop.slug}`);
  const levels = shop.origin_levels.map((o) => ORIGIN_LEVELS[o]).join("、");
  const description = summarize(shop.description) ?? `${shop.name}：${levels}。在${SITE_NAME}看產地等級與證據。`;
  // TODO(待定)：店家照片上線後（M8）放 openGraph.images；目前沒有預設分享圖
  return {
    title: shop.name,
    description,
    alternates: { canonical: url },
    openGraph: { title: shop.name, description, url, siteName: SITE_NAME, locale: "zh_TW", type: "website" },
  };
}

export default async function ShopPage({ params }: Props) {
  const { slug } = await params;
  const shop = await loadShop(slug);
  if (!shop) notFound();

  const [categories, certs, links, products, reviews, stats, materials] = await Promise.all([
    getCategories(),
    getCertificationsByShop(shop.id),
    getPublicShopLinks(shop.id),
    getProductsByShop(shop.id),
    getShopCommunityReviews(shop.id),
    getShopReviewStats(shop.id),
    getPublicMaterials(shop.id),
  ]);
  const categoryNames = new Map(categories.map((c) => [c.slug, c.name]));
  const pageUrl = absoluteUrl(`/shops/${shop.slug}`);
  const embedKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY;
  const embedSrc =
    embedKey && !shop.is_online_only && shop.address
      ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(embedKey)}&q=${encodeURIComponent(`${shop.name} ${shop.address}`)}`
      : null;

  // 區塊順序（版面 v1）。手機照 order 由上到下；桌機左欄 2/3（標題、產地說明、介紹、商品、評論），右欄 1/3 固定（動作、地址、連結、檢舉）
  return (
    <article className="flex flex-col gap-6">
      <JsonLd data={shopJsonLd(shop, pageUrl)} />
      <Breadcrumbs items={[{ label: "首頁", href: "/" }, { label: "找店家", href: "/search" }, { label: shop.name }]} />

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-3 lg:items-start lg:gap-8">
        <div className="contents lg:col-span-2 lg:flex lg:flex-col lg:gap-6">
          <div className="order-1">
            <ShopHeader shop={shop} categoryNames={categoryNames} />
          </div>
          <div className="order-3">
            <OriginInfoCard
              levels={shop.origin_levels}
              verification={shop.origin_verification}
              certs={certs.map((c) => ({ id: c.id, scheme: c.scheme, certNo: c.cert_no, validUntil: c.valid_until, valid: isCertValid(c) }))}
              note={shop.origin_note}
              evidenceHref={safeExternalHref(shop.evidence_url)}
              showGovAttribution={certs.length > 0 || shop.data_sources.includes("gov_mit")}
            />
          </div>
          <div className="order-4">
            <ShopDescription title="店家介紹" text={shop.description} />
          </div>
          {products.length > 0 && (
            <div className="order-5">
              <ShopProducts
                title={COPY.shop.productsTitle}
                moreHref={products.length > PRODUCTS_SHOWN ? searchHref({ type: "products", shop: shop.slug }) : undefined}
              >
                <ProductGrid products={products.slice(0, PRODUCTS_SHOWN)} shopNames={new Map()} />
              </ShopProducts>
            </div>
          )}
          <div className="order-5">
            <ShopMaterials uses={materials.uses} supplies={materials.supplies} />
          </div>
          <div className="order-8">
            <ReviewSection reviews={reviews} stats={stats} writeHref={`/reviews/new?shop=${shop.slug}`} categoryNames={categoryNames} />
          </div>
        </div>

        <div className="contents lg:sticky lg:top-20 lg:flex lg:flex-col lg:gap-6">
          <div className="order-2">
            <ShopActions website={safeExternalHref(shop.website)} shareTitle={shop.name} />
          </div>
          <div className="order-6">
            <ShopAddress
              onlineOnly={shop.is_online_only}
              address={shop.address}
              registeredAddress={shop.registered_address}
              mapsHref={googleMapsHref(shop)}
              embedSrc={embedSrc}
              mapTitle={`${shop.name}的地圖`}
            />
          </div>
          <div className="order-7">
            <ShopLinks links={links} />
          </div>
          <div className="order-9">
            <ReportLink shopSlug={shop.slug} />
            {shop.confirmed_via !== "claim" && (
              <p className="text-sm text-text-muted">
                你是經營者？
                <Link href={`/shops/${shop.slug}/claim`} className="inline-flex min-h-11 items-center text-primary-strong underline underline-offset-4">
                  認領這家店
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
