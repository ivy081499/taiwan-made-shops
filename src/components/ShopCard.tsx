import Link from "next/link";
import { ORIGIN_VERIFICATIONS, type Shop } from "@/lib/types";
import { cardClass } from "./ui/Card";
import { OriginBadge } from "./ui/OriginBadge";
import { cx } from "./ui/cx";

export function ShopCard({ shop, categoryNames }: { shop: Shop; categoryNames?: Map<string, string> }) {
  return (
    <Link
      href={`/shops/${shop.slug}`}
      className={cx(cardClass, "block transition-colors hover:border-border-strong")}
    >
      <h3 className="font-semibold text-text">{shop.name}</h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {shop.origin_levels.map((o) => (
          <OriginBadge key={o} level={o} />
        ))}
      </div>
      {shop.description && <p className="mt-2 line-clamp-2 text-sm text-text-muted">{shop.description}</p>}
      <p className="mt-3 text-xs text-text-muted">
        {shop.categories.map((c) => categoryNames?.get(c) ?? c).join("、")}
        {shop.county ? `．${shop.county}` : ""}
        {`．${ORIGIN_VERIFICATIONS[shop.origin_verification]}`}
        {shop.confirmed_via ? "" : "．未確認"}
      </p>
    </Link>
  );
}
