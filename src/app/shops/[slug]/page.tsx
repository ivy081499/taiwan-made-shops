import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { OriginBadge } from "@/components/ui/OriginBadge";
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
    <article className="flex flex-col gap-6">
      <Link href="/search" className="inline-flex min-h-11 items-center self-start text-sm text-primary-strong underline-offset-4 hover:underline">
        ← 回到搜尋
      </Link>

      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{shop.name}</h1>
          <OriginBadge level={shop.origin_level} />
          {shop.is_verified && (
            <Badge tone="success">已認證店家</Badge>
          )}
        </div>
        {shop.description && <p className="mt-4 text-text">{shop.description}</p>}

        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-text-muted">分類</dt>
            <dd>{shop.category}</dd>
          </div>
          {shop.county && (
            <div>
              <dt className="text-text-muted">縣市</dt>
              <dd>{shop.county}</dd>
            </div>
          )}
          {shop.address && (
            <div>
              <dt className="text-text-muted">地址</dt>
              <dd>{shop.address}</dd>
            </div>
          )}
          {shop.website && (
            <div>
              <dt className="text-text-muted">網站</dt>
              <dd>
                <a href={shop.website} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-primary-strong underline">
                  {shop.website}
                </a>
              </dd>
            </div>
          )}
          {shop.origin_note && (
            <div className="sm:col-span-2">
              <dt className="text-text-muted">產地說明</dt>
              <dd>{shop.origin_note}</dd>
            </div>
          )}
        </dl>
      </Card>

      <EmptyState title="評論功能即將開放" description="品質分數與產地可信度會在下一階段加入。" />
    </article>
  );
}
