export const revalidate = 60;

import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { ShopCard } from "@/components/ShopCard";
import { Card } from "@/components/ui/Card";
import { getCategories } from "@/lib/data/categories";
import { searchShops } from "@/lib/data/shops";

export default async function HomePage() {
  const [{ shops }, categories] = await Promise.all([searchShops({ sort: "newest" }), getCategories()]);
  const names = new Map(categories.map((c) => [c.slug, c.name]));

  return (
    <div className="flex flex-col gap-section">
      <Card className="px-6 py-10 sm:px-10">
        <p className="text-sm font-medium text-accent-strong">支持台貨，從找得到開始</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">找到真正在台灣製造的店家</h1>
        <p className="mt-3 max-w-2xl text-text-muted">
          每家店都標示產地：台灣製造、台灣加工、台灣品牌國外製造，或非台灣製造，買之前就知道。
        </p>
        <div className="mt-6">
          <SearchForm categories={categories} />
        </div>
      </Card>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-xl font-semibold">最新上架</h2>
          <Link href="/search" className="inline-flex min-h-11 items-center text-sm text-primary-strong underline-offset-4 hover:underline">
            看全部店家
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shops.slice(0, 6).map((shop) => (
            <ShopCard key={shop.id} shop={shop} categoryNames={names} />
          ))}
        </div>
      </section>
    </div>
  );
}
