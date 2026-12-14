import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { StarBreakdown } from "@/components/ui/StarBreakdown";
import { StarRating } from "@/components/ui/StarRating";
import { Tabs } from "@/components/ui/Tabs";
import { COPY_REVIEW } from "@/lib/copy-review";
import type { PublicReview, ReviewStats } from "@/lib/data/reviews";
import { REPORTED_ORIGINS, isBadReview } from "@/lib/validation/review";

const C = COPY_REVIEW;
const fmt = (iso: string) => new Date(iso).toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei" });

export type ReviewSectionProps = { reviews: PublicReview[]; stats: ReviewStats; writeHref: string; showProduct?: boolean };

function ReviewItem({ r, showProduct }: { r: PublicReview; showProduct?: boolean }) {
  return (
    <li id={`review-${r.id}`} className="flex flex-col gap-1 border-b border-border py-3 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StarRating label={`${r.quality_score} 星`} value={r.quality_score} />
        <span className="font-medium">{r.author}</span>
        <span className="text-text-muted">{fmt(r.created_at)}</span>
        {r.edited_at && <span className="text-text-muted">{C.edited}</span>}
      </div>
      {showProduct && r.productName && <p className="text-sm text-text-muted">{C.forProduct(r.productName)}</p>}
      <p className="text-sm text-text-muted">{C.boughtAs(REPORTED_ORIGINS[r.reported_origin])}</p>
      <p className="whitespace-pre-wrap break-words">{r.body}</p>
      {r.purchase_note && <p className="text-sm text-text-muted">{r.purchase_note}</p>}
      {r.conflict_of_interest && <p className="text-sm text-text-muted">利害關係：{r.conflict_of_interest}</p>}
      {r.reply && (
        <div className="ml-4 border-l-2 border-border pl-3">
          <p className="text-sm font-medium">{C.shopReply}</p>
          <p className="whitespace-pre-wrap break-words text-sm">{r.reply}</p>
        </div>
      )}
      <p>
        <Link href={`/report?review=${r.id}`} className="inline-flex min-h-11 items-center text-sm text-text-muted underline">
          {C.report}
        </Link>
      </p>
    </li>
  );
}

// 評論區：平均星等、回報比例、星等分布長條、好評／負評分頁（由星等決定，界線 review_bad_max_stars）
export function ReviewSection({ reviews, stats, writeHref, showProduct }: ReviewSectionProps) {
  const good = reviews.filter((r) => !isBadReview(r.quality_score, stats.badMax));
  const bad = reviews.filter((r) => isBadReview(r.quality_score, stats.badMax));
  const list = (items: PublicReview[]) =>
    items.length ? (
      <ul>
        {items.map((r) => (
          <ReviewItem key={r.id} r={r} showProduct={showProduct} />
        ))}
      </ul>
    ) : (
      <p className="py-3 text-text-muted">{C.empty}</p>
    );

  return (
    <section aria-labelledby="reviews-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="reviews-title" className="text-xl font-semibold">{C.sectionTitle}</h2>
        <ButtonLink href={writeHref} size="sm">{C.write}</ButtonLink>
      </div>
      {stats.total === 0 ? (
        <EmptyState title={C.empty} />
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-6">
            <div className="flex flex-col gap-1">
              {stats.avg !== null && <p className="text-2xl font-bold">{C.avg(stats.avg)}</p>}
              {stats.originConfirmedPct !== null && <p className="text-sm text-text-muted">{C.originPct(stats.originConfirmedPct)}</p>}
            </div>
            <StarBreakdown counts={stats.counts} className="flex-1" />
          </div>
          <Tabs
            label={C.sectionTitle}
            tabs={[
              { id: "good", label: C.goodTab(good.length), content: list(good) },
              { id: "bad", label: C.badTab(bad.length), content: list(bad) },
            ]}
          />
        </>
      )}
    </section>
  );
}
