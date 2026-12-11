import Link from "next/link";
import type { Shop } from "@/lib/types";
import { OriginBadge } from "./OriginBadge";

export function ShopCard({ shop }: { shop: Shop }) {
  return (
    <Link
      href={`/shops/${shop.slug}`}
      className="block rounded-xl border border-stone-200 bg-white p-5 transition hover:border-stone-400 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-stone-900">{shop.name}</h3>
        <OriginBadge level={shop.origin_level} />
      </div>
      {shop.description && (
        <p className="mt-2 line-clamp-2 text-sm text-stone-600">{shop.description}</p>
      )}
      <p className="mt-3 text-xs text-stone-500">
        {shop.category}
        {shop.county ? `．${shop.county}` : ""}
        {shop.is_verified ? "．已認證店家" : ""}
      </p>
    </Link>
  );
}
