export const revalidate = 60;

import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { ShopCard } from "@/components/ShopCard";
import { getShops } from "@/lib/shops";

export default async function HomePage() {
  const shops = (await getShops()).slice(0, 6);

  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-white px-6 py-12 ring-1 ring-stone-200 sm:px-10">
        <p className="text-sm font-medium text-red-700">支持台貨，從找得到開始</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">
          找到真正在台灣製造的店家
        </h1>
        <p className="mt-3 max-w-2xl text-stone-600">
          每家店都標示產地：台灣製造、台灣加工、台灣品牌國外製造，或非台灣製造，買之前就知道。
        </p>
        <div className="mt-8">
          <SearchForm />
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-xl font-semibold">最新收錄</h2>
          <Link href="/search" className="text-sm text-stone-600 hover:text-stone-900">
            看全部 →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((shop) => (
            <ShopCard key={shop.id} shop={shop} />
          ))}
        </div>
      </section>
    </div>
  );
}
