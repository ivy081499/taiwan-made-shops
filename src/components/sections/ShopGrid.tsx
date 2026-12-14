import { ShopCard } from "@/components/ShopCard";
import type { Shop } from "@/lib/types";

export type ShopGridProps = { shops: Shop[]; categoryNames: Map<string, string>; reviewCounts?: Map<string, number>; columns?: 2 | 3 };

// 店家卡片網格：手機一欄
export function ShopGrid({ shops, categoryNames, reviewCounts, columns = 3 }: ShopGridProps) {
  return (
    <ul className={columns === 3 ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-4 sm:grid-cols-2"}>
      {shops.map((shop) => (
        <li key={shop.id} className="grid">
          <ShopCard shop={shop} categoryNames={categoryNames} reviewCount={reviewCounts?.get(shop.id) ?? 0} />
        </li>
      ))}
    </ul>
  );
}
