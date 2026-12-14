import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { cardClass } from "@/components/ui/Card";
import { cx } from "@/components/ui/cx";
import { COPY_COMMUNITY_REVIEW } from "@/lib/copy-community-review";
import type { CommunityHit } from "@/lib/data/community-reviews";
import { REPORTED_ORIGINS } from "@/lib/validation/community-review";

const C = COPY_COMMUNITY_REVIEW;
const fmt = (iso: string) => new Date(iso).toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei" });

export type CommunityReviewHitsProps = { hits: CommunityHit[]; total: number; categoryNames: Map<string, string> };

// 搜尋頁「使用者留下的評論」：店名（有對到店家才連過去）、商品種類、回報等級、日期、內容前兩行
export function CommunityReviewHits({ hits, total, categoryNames }: CommunityReviewHitsProps) {
  if (!total) return null;
  return (
    <section aria-labelledby="community-hits" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2 border-t border-border pt-6">
        <h2 id="community-hits" className="text-xl font-bold">
          {C.searchTitle}
        </h2>
        <p className="text-sm text-text-muted">{C.searchCount(total)}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {hits.map((h) => (
          <li key={h.id} className={cx(cardClass, "flex flex-col gap-2")}>
            <h3 className="text-lg font-bold">
              {h.shopSlug ? (
                <Link href={`/shops/${h.shopSlug}#review-${h.id}`} className="underline-offset-4 hover:underline">
                  {h.shop_name}
                </Link>
              ) : (
                h.shop_name
              )}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <Badge tone={h.reported_origin === "unsure" ? "neutral" : h.reported_origin === "not_taiwan" ? "warning" : "primary"}>
                {REPORTED_ORIGINS[h.reported_origin]}
              </Badge>
              <Badge>{categoryNames.get(h.category) ?? h.category}</Badge>
              <Badge>{C.author}</Badge>
            </div>
            <p className="line-clamp-2 text-sm text-text-muted">{h.body}</p>
            <p className="mt-auto text-xs text-text-muted">{fmt(h.created_at)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
