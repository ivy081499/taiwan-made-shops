import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { OriginBadge } from "@/components/ui/OriginBadge";
import { getCategories } from "@/lib/data/categories";
import { getShopBySlug } from "@/lib/data/shops";
import { ORIGIN_VERIFICATIONS, SHOP_ROLES } from "@/lib/types";
import { EXTERNAL_REL, safeExternalHref } from "@/lib/validation/url";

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
  const categoryName = new Map((await getCategories()).map((c) => [c.slug, c.name]));
  const website = safeExternalHref(shop.website);

  return (
    <article className="flex flex-col gap-6">
      <Link href="/search" className="inline-flex min-h-11 items-center self-start text-sm text-primary-strong underline-offset-4 hover:underline">
        ← 回到搜尋
      </Link>

      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{shop.name}</h1>
          {shop.origin_levels.map((o) => (
            <OriginBadge key={o} level={o} />
          ))}
          <Badge tone={shop.origin_verification === "official" ? "success" : "neutral"}>
            {ORIGIN_VERIFICATIONS[shop.origin_verification]}
          </Badge>
          <Badge tone={shop.confirmed_via ? "primary" : "warning"}>{shop.confirmed_via ? "已確認" : "未確認"}</Badge>
        </div>
        {shop.description && <p className="mt-4 text-text">{shop.description}</p>}

        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-text-muted">類別</dt>
            <dd>{shop.categories.map((c) => categoryName.get(c) ?? c).join("、")}</dd>
          </div>
          <div>
            <dt className="text-text-muted">角色</dt>
            <dd>{shop.roles.map((r) => SHOP_ROLES[r]).join("、")}</dd>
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
          {website && (
            <div>
              <dt className="text-text-muted">網站</dt>
              <dd>
                <a href={website} target="_blank" rel={EXTERNAL_REL} className="break-all text-primary-strong underline">
                  {website}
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

      <EmptyState title="評論功能即將開放" description="下一階段開放登入後寫評論：星等代表品質，並可回報買到的是哪一類產地。" />
    </article>
  );
}
