import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { cardClass } from "@/components/ui/Card";
import { OriginBadge } from "@/components/ui/OriginBadge";
import { cx } from "@/components/ui/cx";
import { COPY } from "@/lib/copy";
import { ORIGIN_VERIFICATIONS, type OriginLevel, type Product } from "@/lib/types";
import { EXTERNAL_REL } from "@/lib/validation/url";
import { searchHref } from "./search-url";

export type ProductHeaderProps = {
  product: Pick<Product, "name" | "brand" | "model" | "origin_level" | "origin_verification" | "category">;
  categoryName: string;
};

// 商品標題區：商品名、品牌與型號、產地等級標章（一個）、可信度、類別
export function ProductHeader({ product, categoryName }: ProductHeaderProps) {
  const sub = [product.brand, product.model].filter(Boolean).join("．");
  return (
    <header className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold sm:text-3xl">{product.name}</h1>
      {sub && <p className="text-text-muted">{sub}</p>}
      <div className="flex flex-wrap items-center gap-1.5">
        <OriginBadge level={product.origin_level} />
        <Badge tone={product.origin_verification === "official" ? "success" : "neutral"}>
          {ORIGIN_VERIFICATIONS[product.origin_verification]}
        </Badge>
        <Link
          href={searchHref({ type: "products", categories: [product.category] })}
          className="inline-flex min-h-11 items-center rounded-pill border border-border bg-surface px-3 text-sm text-text hover:bg-surface-muted"
        >
          #{categoryName}
        </Link>
      </div>
    </header>
  );
}

export type ProductImageProps = { src: string | null; alt: string };

// 商品圖：有才顯示，4:3，lazy 載入（R2 圖片不走 Next 圖片最佳化）
export function ProductImage({ src, alt }: ProductImageProps) {
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={800} height={600} loading="lazy" className="aspect-[4/3] w-full rounded-md border border-border object-cover" />
  );
}

export type ProductShopCardProps = {
  shop: { slug: string; name: string; origin_levels: OriginLevel[]; county: string | null; is_online_only: boolean };
  /** 已經過 safeExternalHref */
  buyHref: string | null;
  price: number | null;
};

// 所屬店家卡：店名、店家的產地等級、縣市 → 店家頁；前往購買頁；參考價
export function ProductShopCard({ shop, buyHref, price }: ProductShopCardProps) {
  return (
    <section aria-labelledby="product-shop" className="flex flex-col gap-3">
      <h2 id="product-shop" className="text-lg font-semibold">
        {COPY.product.shopCardTitle}
      </h2>
      <Link href={`/shops/${shop.slug}`} className={cx(cardClass, "flex flex-col gap-2 hover:border-border-strong")}>
        <span className="font-semibold text-text">{shop.name}</span>
        <span className="flex flex-wrap gap-1.5">
          {shop.origin_levels.map((o) => (
            <OriginBadge key={o} level={o} />
          ))}
        </span>
        <span className="text-xs text-text-muted">{shop.is_online_only ? "網路商店" : (shop.county ?? "")}</span>
      </Link>
      {price != null && (
        <p className="text-text">
          {COPY.product.referencePrice} NT${price.toLocaleString("zh-TW")}
        </p>
      )}
      {buyHref && (
        <a href={buyHref} target="_blank" rel={EXTERNAL_REL} className={buttonClass("primary")}>
          {COPY.product.buyLink}
          <span className="sr-only">（另開分頁）</span>
        </a>
      )}
    </section>
  );
}

export type ShopProductsProps = { title: string; children: React.ReactNode; moreHref?: string };

// 店家頁的商品區：最多 6 張，多的顯示「看全部商品」
export function ShopProducts({ title, children, moreHref }: ShopProductsProps) {
  return (
    <section aria-labelledby="shop-products" className="flex flex-col gap-3">
      <h2 id="shop-products" className="text-lg font-semibold">
        {title}
      </h2>
      {children}
      {moreHref && (
        <Link href={moreHref} className="inline-flex min-h-11 items-center self-start text-sm text-primary-strong underline-offset-4 hover:underline">
          看全部商品
        </Link>
      )}
    </section>
  );
}
