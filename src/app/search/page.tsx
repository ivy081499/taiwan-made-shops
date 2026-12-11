import type { Metadata } from "next";
import { SearchForm } from "@/components/SearchForm";
import { ShopCard } from "@/components/ShopCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getShops } from "@/lib/shops";
import type { ShopFilters } from "@/lib/types";

export const metadata: Metadata = { title: "找店家" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function pick(v: string | string[] | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.trim() ? s.trim() : undefined;
}

export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const filters: ShopFilters = {
    q: pick(params.q),
    category: pick(params.category),
    county: pick(params.county),
    origin: pick(params.origin),
  };
  const shops = await getShops(filters);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">找店家</h1>
      <SearchForm filters={filters} />
      <p className="text-sm text-text-muted">共 {shops.length} 家</p>
      {shops.length === 0 ? (
        <EmptyState title="找不到符合的店家。" description="試試少選幾個條件。" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((shop) => (
            <ShopCard key={shop.id} shop={shop} />
          ))}
        </div>
      )}
    </div>
  );
}
