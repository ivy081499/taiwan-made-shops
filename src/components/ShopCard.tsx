import Link from "next/link";
import type { Shop } from "@/lib/types";
import { cardClass } from "./ui/Card";
import { OriginBadge } from "./ui/OriginBadge";
import { cx } from "./ui/cx";

export function ShopCard({ shop }: { shop: Shop }) {
  return (
    <Link
      href={`/shops/${shop.slug}`}
      className={cx(cardClass, "block transition-colors hover:border-border-strong")}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-text">{shop.name}</h3>
        <OriginBadge level={shop.origin_level} />
      </div>
      {shop.description && (
        <p className="mt-2 line-clamp-2 text-sm text-text-muted">{shop.description}</p>
      )}
      <p className="mt-3 text-xs text-text-muted">
        {shop.category}
        {shop.county ? `．${shop.county}` : ""}
        {shop.is_verified ? "．已認證店家" : ""}
      </p>
    </Link>
  );
}
