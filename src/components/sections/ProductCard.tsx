import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { cardClass } from "@/components/ui/Card";
import { OriginBadge } from "@/components/ui/OriginBadge";
import { cx } from "@/components/ui/cx";
import { COPY } from "@/lib/copy";
import { ORIGIN_VERIFICATIONS, type Product } from "@/lib/types";

export type ProductCardProps = { product: Product; shopName?: string };

// 商品卡片：商品名、產地等級標章、可信度小標、所屬店家、參考價
export function ProductCard({ product, shopName }: ProductCardProps) {
  return (
    <Link
      href={`/products/${product.slug}`}
      className={cx(cardClass, "flex flex-col gap-2 transition-colors hover:border-border-strong")}
    >
      <h3 className="font-semibold text-text">{product.name}</h3>
      <div className="flex flex-wrap gap-1.5">
        <OriginBadge level={product.origin_level} />
        <Badge tone={product.origin_verification === "official" ? "success" : "neutral"}>
          {ORIGIN_VERIFICATIONS[product.origin_verification]}
        </Badge>
      </div>
      <p className="mt-auto text-xs text-text-muted">
        {[shopName, product.price_twd != null ? `${COPY.product.referencePrice} NT$${product.price_twd.toLocaleString("zh-TW")}` : null]
          .filter(Boolean)
          .join("．")}
      </p>
    </Link>
  );
}

export type ProductGridProps = { products: Product[]; shopNames: Map<string, string> };

export function ProductGrid({ products, shopNames }: ProductGridProps) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((p) => (
        <li key={p.id} className="grid">
          <ProductCard product={p} shopName={shopNames.get(p.shop_id)} />
        </li>
      ))}
    </ul>
  );
}
