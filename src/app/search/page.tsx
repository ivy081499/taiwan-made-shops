import type { Metadata } from "next";
import { SearchForm } from "@/components/SearchForm";
import { ShopCard } from "@/components/ShopCard";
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
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">找店家</h1>
      <SearchForm filters={filters} />
      <p className="text-sm text-stone-500">共 {shops.length} 家</p>
      {shops.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-stone-500 ring-1 ring-stone-200">
          沒有符合的店家，換個關鍵字或條件試試看。
        </p>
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
