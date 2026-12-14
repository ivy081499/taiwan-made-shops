import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { COPY_COMMUNITY_REVIEW } from "@/lib/copy-community-review";
import type { ShopReviewStats, ShownReview } from "@/lib/data/community-reviews";
import { REPORTED_ORIGINS } from "@/lib/validation/community-review";

const C = COPY_COMMUNITY_REVIEW;
const fmt = (iso: string) => new Date(iso).toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei" });

export type ReviewSectionProps = {
  reviews: ShownReview[];
  stats: ShopReviewStats;
  writeHref: string;
  categoryNames: Map<string, string>;
};

function ReviewItem({ r, categoryNames }: { r: ShownReview; categoryNames: Map<string, string> }) {
  return (
    <li id={`review-${r.id}`} className="flex flex-col gap-1.5 border-b border-border py-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-medium">{C.author}</span>
        <span className="text-text-muted">{fmt(r.created_at)}</span>
        <span className="text-text-muted">{C.categoryLabel(categoryNames.get(r.category) ?? r.category)}</span>
      </div>
      <p className="text-sm font-medium text-primary-strong">{C.boughtAs(REPORTED_ORIGINS[r.reported_origin])}</p>
      <p className="whitespace-pre-wrap break-words">{r.body}</p>
      {r.media.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-2">
          {r.media.map((m, i) =>
            m.kind === "image" ? (
              <li key={i}>
                <a href={m.url} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- 私人桶的短效網址，不走圖片轉檔 */}
                  <img src={m.url} alt={`評論照片 ${i + 1}`} loading="lazy" width={120} height={120} className="size-30 rounded-md border border-border object-cover" />
                </a>
              </li>
            ) : (
              <li key={i}>
                <video src={m.url} controls preload="none" className="h-30 max-w-60 rounded-md border border-border bg-surface-muted" aria-label={`評論影片 ${i + 1}`} />
              </li>
            ),
          )}
        </ul>
      )}
      {r.reply && (
        <div className="mt-1 ml-4 border-l-2 border-primary pl-3">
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

// 評論區（12/15）：沒有星等；摘要是評論數與回報「和標示一樣」的比例
export function ReviewSection({ reviews, stats, writeHref, categoryNames }: ReviewSectionProps) {
  return (
    <section aria-labelledby="reviews-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="reviews-title" className="text-2xl font-bold">
          {C.sectionTitle}
        </h2>
        <ButtonLink href={writeHref} size="sm">
          {C.write}
        </ButtonLink>
      </div>
      {reviews.length === 0 ? (
        <EmptyState title={C.empty} />
      ) : (
        <>
          <p className="text-sm text-text-muted">
            {C.count(stats.total)}
            {stats.originConfirmedPct !== null && `，${C.originPct(stats.originConfirmedPct)}`}
          </p>
          <ul>
            {reviews.map((r) => (
              <ReviewItem key={r.id} r={r} categoryNames={categoryNames} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
