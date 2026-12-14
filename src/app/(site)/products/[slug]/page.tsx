import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getPublishedShopsByIds } from "@/lib/data/shops";
import { Breadcrumbs } from "@/components/sections/Breadcrumbs";
import { OriginInfoCard } from "@/components/sections/OriginInfoCard";
import { ReportLink } from "@/components/sections/PageFooterNote";
import { ReviewSection } from "@/components/sections/ReviewSection";
import { getBadMaxStars, getProductReviews, statsFromReviews } from "@/lib/data/reviews";
import { ProductHeader, ProductImage, ProductShopCard } from "@/components/sections/ProductSections";
import { absoluteUrl, summarize } from "@/components/sections/seo";
import { COPY } from "@/lib/copy";
import { getCategories } from "@/lib/data/categories";
import { getProductBySlug } from "@/lib/data/products";
import { getCertificationsByShop, isCertValid } from "@/lib/data/shop-details";
import { SITE_NAME } from "@/lib/site";
import { ORIGIN_LEVELS } from "@/lib/types";
import { safeExternalHref } from "@/lib/validation/url";

export const revalidate = 300;
// 不預先產生；第一次有人看時產生並快取 300 秒（ISR）
export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

// 商品沒上架或所屬店家沒上架 → null（回 404）
const loadProduct = cache(async (slug: string) => {
  const product = await getProductBySlug(slug);
  if (!product) return null;
  const shop = (await getPublishedShopsByIds([product.shop_id])).get(product.shop_id);
  return shop ? { product, shop } : null;
});

// R2 公開網址＋路徑；沒設定或不是 https 就不顯示
function mediaUrl(path: string | null): string | null {
  const base = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
  if (!path || !base) return null;
  return safeExternalHref(`${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadProduct(slug);
  if (!data) return { title: COPY.product.notFound, robots: { index: false } };
  const { product, shop } = data;
  const url = absoluteUrl(`/products/${product.slug}`);
  const description =
    summarize(product.description) ?? `${product.name}（${shop.name}）：${ORIGIN_LEVELS[product.origin_level]}。在${SITE_NAME}看產地等級與證據。`;
  const image = mediaUrl(product.image_path);
  return {
    title: product.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: product.name,
      description,
      url,
      siteName: SITE_NAME,
      locale: "zh_TW",
      type: "website",
      ...(image ? { images: [{ url: image }] } : {}),
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const data = await loadProduct(slug);
  if (!data) notFound();
  const { product, shop } = data;

  const [categories, shopCerts, reviews, badMax] = await Promise.all([
    getCategories(),
    getCertificationsByShop(product.shop_id),
    getProductReviews(product.id),
    getBadMaxStars(),
  ]);
  const categoryName = categories.find((c) => c.slug === product.category)?.name ?? product.category;
  const certs = shopCerts.filter((c) => c.product_id === product.id);

  // 區塊順序（版面 v1）。桌機左欄：標題、圖、產地說明、評論；右欄：所屬店家、檢舉
  return (
    <article className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ label: "首頁", href: "/" }, { label: "找商品", href: "/search?type=products" }, { label: product.name }]}
      />
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-3 lg:items-start lg:gap-8">
        <div className="contents lg:col-span-2 lg:flex lg:flex-col lg:gap-6">
          <div className="order-1">
            <ProductHeader product={product} categoryName={categoryName} />
          </div>
          <div className="order-2">
            <ProductImage src={mediaUrl(product.image_path)} alt={`${shop.name}的${product.name}商品照`} />
          </div>
          <div className="order-3">
            <OriginInfoCard
              levels={[product.origin_level]}
              verification={product.origin_verification}
              certs={certs.map((c) => ({ id: c.id, scheme: c.scheme, certNo: c.cert_no, validUntil: c.valid_until, valid: isCertValid(c) }))}
              maxCerts={10}
              note={product.origin_note}
              evidenceHref={null}
              showGovAttribution={certs.length > 0}
            />
          </div>
          {product.description && (
            <div className="order-4">
              <p className="whitespace-pre-line break-words text-text">{product.description}</p>
            </div>
          )}
          <div className="order-6">
            <ReviewSection
              reviews={reviews}
              stats={statsFromReviews(reviews, badMax)}
              writeHref={`/shops/${shop.slug}/review?product=${encodeURIComponent(product.slug)}`}
            />
          </div>
        </div>
        <div className="contents lg:sticky lg:top-20 lg:flex lg:flex-col lg:gap-6">
          <div className="order-5">
            <ProductShopCard shop={shop} buyHref={safeExternalHref(product.product_url)} price={product.price_twd} />
          </div>
          <div className="order-7">
            <ReportLink shopSlug={shop.slug} productSlug={product.slug} />
          </div>
        </div>
      </div>
    </article>
  );
}
