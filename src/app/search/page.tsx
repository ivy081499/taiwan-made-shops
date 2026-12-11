import type { Metadata } from "next";
import { SearchForm } from "@/components/SearchForm";
import { ShopCard } from "@/components/ShopCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCategories } from "@/lib/data/categories";
import { searchShops } from "@/lib/data/shops";
import { ORIGIN_LEVELS, SHOP_ROLES, SORTS, type OriginLevel, type ShopFilters, type ShopRole, type SortKey } from "@/lib/types";

export const metadata: Metadata = { title: "找店家" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function all(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v : v ? [v] : []).map((s) => s.trim()).filter(Boolean);
}
const one = (v: string | string[] | undefined) => all(v)[0];
const only = <T extends string>(vals: string[], allowed: Record<T, unknown>) =>
  vals.filter((x): x is T => x in allowed);

export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const sort = one(params.sort);
  const filters: ShopFilters = {
    q: one(params.q),
    categories: all(params.category),
    county: one(params.county),
    origins: only<OriginLevel>(all(params.origin), ORIGIN_LEVELS),
    roles: only<ShopRole>(all(params.role), SHOP_ROLES),
    sort: sort && sort in SORTS ? (sort as SortKey) : undefined,
    page: Number(one(params.page)) || 1,
  };
  const [result, categories] = await Promise.all([searchShops(filters), getCategories()]);
  const names = new Map(categories.map((c) => [c.slug, c.name]));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">找店家</h1>
      <SearchForm filters={filters} categories={categories} />
      <p className="text-sm text-text-muted">共 {result.total} 家</p>
      {result.shops.length === 0 ? (
        <EmptyState title="找不到符合的店家。" description="試試少選幾個條件。" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.shops.map((shop) => (
            <ShopCard key={shop.id} shop={shop} categoryNames={names} />
          ))}
        </div>
      )}
    </div>
  );
}
