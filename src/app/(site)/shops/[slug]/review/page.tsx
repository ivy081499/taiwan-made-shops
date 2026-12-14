import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { OriginBadge } from "@/components/ui/OriginBadge";
import { loginPath, onboardingPath } from "@/lib/auth/routes";
import { getSessionUser } from "@/lib/auth/server";
import { COPY_REVIEW } from "@/lib/copy-review";
import { getMyProfile, needsOnboarding } from "@/lib/data/me";
import { getProductsByShop } from "@/lib/data/products";
import { getBadMaxStars, getMyReviewForShop, hasAnyReview } from "@/lib/data/reviews";
import { getShopBySlug } from "@/lib/data/shops";
import { ReviewForm } from "./ReviewForm";

export const metadata: Metadata = { title: COPY_REVIEW.writeTitle, robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// 寫評論 /shops/[slug]/review（M8）：一帳號一店一評，已經評過就變編輯
export default async function ReviewPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const productSlug = typeof sp.product === "string" ? sp.product : "";
  const here = `/shops/${slug}/review${productSlug ? `?product=${encodeURIComponent(productSlug)}` : ""}`;

  const shop = await getShopBySlug(slug);
  if (!shop) notFound();
  const session = await getSessionUser();
  if (!session) redirect(loginPath(here));
  const { supabase, user } = session;
  if (await needsOnboarding(supabase, user.id)) redirect(onboardingPath(here));

  const [profile, products, mine, badMax, first] = await Promise.all([
    getMyProfile(supabase, user.id),
    getProductsByShop(shop.id),
    getMyReviewForShop(supabase, user.id, shop.id),
    getBadMaxStars(),
    hasAnyReview(supabase, user.id).then((x) => !x),
  ]);
  const editable = !mine || mine.status === "published" || (mine.status === "hidden" && mine.evidence_due_at);
  const preset = products.find((p) => p.slug === productSlug)?.id ?? "";

  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{mine ? COPY_REVIEW.editTitle : COPY_REVIEW.writeTitle}</h1>
        <p className="text-lg font-medium">{shop.name}</p>
        <div className="flex flex-wrap gap-1">
          {shop.origin_levels.map((o) => (
            <OriginBadge key={o} level={o} />
          ))}
        </div>
      </div>
      {profile?.is_banned || !editable ? (
        <p role="status" className="rounded-md border border-warning bg-warning-surface px-3 py-2">
          {profile?.is_banned ? COPY_REVIEW.errors.forbidden : COPY_REVIEW.errors.notFound}
        </p>
      ) : (
        <ReviewForm
          shopSlug={shop.slug}
          shopLevels={shop.origin_levels}
          products={products.map((p) => ({ id: p.id, name: p.name, level: p.origin_level }))}
          badMax={badMax}
          needTurnstile={first && !mine}
          initial={
            mine
              ? {
                  reviewId: mine.id,
                  productId: mine.product_id ?? "",
                  quality: mine.quality_score,
                  reportedOrigin: mine.reported_origin,
                  body: mine.body,
                  purchaseNote: mine.purchase_note ?? "",
                  conflict: mine.conflict_of_interest ?? "",
                }
              : { reviewId: "", productId: preset, quality: 0, reportedOrigin: "", body: "", purchaseNote: "", conflict: "" }
          }
        />
      )}
    </div>
  );
}
