import Link from "next/link";
import { COPY } from "@/lib/copy";
import { ORIGIN_VERIFICATIONS, SHOP_ROLES, type Shop } from "@/lib/types";
import { Badge } from "./ui/Badge";
import { cardClass } from "./ui/Card";
import { OriginBadge } from "./ui/OriginBadge";
import { cx } from "./ui/cx";

const MAX_CATEGORIES = 3;

// 店家卡片（首頁和搜尋共用，spec/02-pages.md「店家卡片」）
export function ShopCard({ shop, categoryNames, reviewCount = 0 }: { shop: Shop; categoryNames?: Map<string, string>; reviewCount?: number }) {
  const cats = shop.categories.slice(0, MAX_CATEGORIES);
  const more = shop.categories.length - cats.length;
  return (
    <Link
      href={`/shops/${shop.slug}`}
      className={cx(cardClass, "flex flex-col gap-2.5 transition-colors hover:border-primary")}
    >
      <h3 className="font-heading text-lg font-bold text-text">{shop.name}</h3>
      <div className="flex flex-wrap gap-1.5">
        {shop.origin_levels.map((o) => (
          <OriginBadge key={o} level={o} />
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone={shop.origin_verification === "official" ? "success" : "neutral"}>
          {ORIGIN_VERIFICATIONS[shop.origin_verification]}
        </Badge>
        <Badge tone={shop.confirmed_via ? "primary" : "neutral"}>
          {shop.confirmed_via ? COPY.shop.confirmed : COPY.shop.unconfirmed}
        </Badge>
        {shop.roles.includes("maker") && <Badge tone="primary">{SHOP_ROLES.maker}</Badge>}
      </div>
      {shop.description && <p className="line-clamp-2 text-sm text-text-muted">{shop.description}</p>}
      <p className="mt-auto text-xs text-text-muted">
        {[
          cats.map((c) => `#${categoryNames?.get(c) ?? c}`).join(" ") + (more > 0 ? ` +${more}` : ""),
          shop.is_online_only ? "網路商店" : shop.county,
          reviewCount ? `${reviewCount} 則評論` : "尚無評論",
        ]
          .filter(Boolean)
          .join("．")}
      </p>
    </Link>
  );
}
