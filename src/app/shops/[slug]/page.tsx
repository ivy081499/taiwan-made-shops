import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OriginBadge } from "@/components/OriginBadge";
import { getShopBySlug } from "@/lib/shops";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const shop = await getShopBySlug(slug);
  return { title: shop?.name ?? "找不到店家" };
}

export default async function ShopPage({ params }: Props) {
  const { slug } = await params;
  const shop = await getShopBySlug(slug);
  if (!shop) notFound();

  return (
    <article className="space-y-8">
      <Link href="/search" className="text-sm text-stone-500 hover:text-stone-900">
        ← 回到搜尋
      </Link>

      <header className="rounded-2xl bg-white p-8 ring-1 ring-stone-200">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{shop.name}</h1>
          <OriginBadge level={shop.origin_level} />
          {shop.is_verified && (
            <span className="text-xs font-medium text-emerald-700">已認證店家</span>
          )}
        </div>
        {shop.description && <p className="mt-4 text-stone-700">{shop.description}</p>}

        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-stone-500">分類</dt>
            <dd>{shop.category}</dd>
          </div>
          {shop.county && (
            <div>
              <dt className="text-stone-500">縣市</dt>
              <dd>{shop.county}</dd>
            </div>
          )}
          {shop.address && (
            <div>
              <dt className="text-stone-500">地址</dt>
              <dd>{shop.address}</dd>
            </div>
          )}
          {shop.website && (
            <div>
              <dt className="text-stone-500">網站</dt>
              <dd>
                <a href={shop.website} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                  {shop.website}
                </a>
              </dd>
            </div>
          )}
          {shop.origin_note && (
            <div className="sm:col-span-2">
              <dt className="text-stone-500">產地說明</dt>
              <dd>{shop.origin_note}</dd>
            </div>
          )}
        </dl>
      </header>

      <section className="rounded-2xl border border-dashed border-stone-300 p-8 text-center text-stone-500">
        評論功能（品質分數、產地可信度）會在第二階段加入。
      </section>
    </article>
  );
}
