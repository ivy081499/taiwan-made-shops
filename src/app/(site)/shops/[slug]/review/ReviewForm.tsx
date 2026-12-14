"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StarRatingInput } from "@/components/ui/StarRating";
import { Textarea } from "@/components/ui/Textarea";
import { Turnstile } from "@/components/ui/Turnstile";
import { useToast } from "@/components/ui/Toast";
import { saveReview, type ReviewState } from "@/lib/actions/reviews";
import { COPY_REVIEW } from "@/lib/copy-review";
import type { OriginLevel } from "@/lib/types";
import { REPORTED_ORIGINS, isBadReview, needsEvidence, type ReportedOrigin } from "@/lib/validation/review";

const C = COPY_REVIEW;

type Initial = {
  reviewId: string;
  productId: string;
  quality: number;
  reportedOrigin: ReportedOrigin | "";
  body: string;
  purchaseNote: string;
  conflict: string;
};

type Props = {
  shopSlug: string;
  shopLevels: OriginLevel[];
  products: { id: string; name: string; level: OriginLevel }[];
  badMax: number;
  needTurnstile: boolean;
  initial: Initial;
};

// 欄位順序照 spec/02-pages.md 流程 B。照片影片（R2）還沒開放：需要證據的回報先擋下並說明。
export function ReviewForm({ shopSlug, shopLevels, products, badMax, needTurnstile, initial }: Props) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(saveReview, {});
  const [quality, setQuality] = useState(initial.quality);
  const [reported, setReported] = useState<ReportedOrigin | "">(initial.reportedOrigin);
  const [productId, setProductId] = useState(initial.productId);
  const dirty = useRef(false);
  const router = useRouter();
  const toast = useToast();
  const err = state.errors ?? {};

  const claimed = productId ? [products.find((p) => p.id === productId)?.level ?? shopLevels[0]] : shopLevels;
  const blocked = needsEvidence(reported, claimed);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  useEffect(() => {
    if (!state.ok || !state.slug) return;
    dirty.current = false;
    toast.show(state.edited ? C.updated : C.submitted);
    router.push(`/shops/${state.slug}#my-review`);
    router.refresh();
  }, [state, toast, router]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      onChange={() => {
        dirty.current = true;
      }}
      className="flex flex-col gap-5"
      noValidate
    >
      <input type="hidden" name="shopSlug" value={shopSlug} />
      <input type="hidden" name="reviewId" value={initial.reviewId} />
      {state.message && (
        <p role="alert" className="rounded-md border border-danger px-3 py-2 text-danger">
          {state.message}
        </p>
      )}

      {products.length > 0 && (
        <Select
          name="productId"
          label={C.product}
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          options={[{ value: "", label: C.productNone }, ...products.map((p) => ({ value: p.id, label: p.name }))]}
          error={err.productId}
        />
      )}

      <div
        onChange={(e) => {
          const t = e.target as HTMLInputElement;
          if (t.name === "quality") setQuality(Number(t.value));
        }}
        className="flex flex-col gap-1"
      >
        <StarRatingInput name="quality" label={C.quality} defaultValue={initial.quality || undefined} />
        {quality > 0 && (
          <p role="status" className="text-sm text-text-muted">
            {isBadReview(quality, badMax) ? C.badZone : C.goodZone}
          </p>
        )}
        {err.quality && <p className="text-sm text-danger">{err.quality}</p>}
      </div>

      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm font-medium">{C.reportedOrigin}</legend>
        <p className="text-sm text-text-muted">{C.reportedOriginHint}</p>
        {(Object.keys(REPORTED_ORIGINS) as ReportedOrigin[]).map((o) => (
          <label key={o} className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name="reportedOrigin"
              value={o}
              defaultChecked={initial.reportedOrigin === o}
              onChange={() => setReported(o)}
              className="size-5"
            />
            {REPORTED_ORIGINS[o]}
          </label>
        ))}
        {err.reportedOrigin && <p className="text-sm text-danger">{err.reportedOrigin}</p>}
      </fieldset>

      <Textarea name="body" label={C.body} hint={C.bodyHint} required maxLength={2000} rows={6} defaultValue={initial.body} error={err.body} />
      <Input name="purchaseNote" label={C.purchaseNote} maxLength={200} defaultValue={initial.purchaseNote} error={err.purchaseNote} />
      <Input name="conflict" label={C.conflict} hint={C.conflictHint} maxLength={200} defaultValue={initial.conflict} error={err.conflict} />

      <section aria-labelledby="media-title" className="flex flex-col gap-1">
        <h2 id="media-title" className="text-sm font-medium">{C.media}</h2>
        <p className="text-sm text-text-muted">{C.mediaComing}</p>
      </section>

      {needTurnstile && <Turnstile />}

      {blocked && (
        <p id="evidence-blocked" role="status" className="rounded-md border border-warning bg-warning-surface px-3 py-2">
          {C.evidenceBlocked}
        </p>
      )}

      <div className="flex gap-3">
        <Button type="submit" disabled={pending || blocked} aria-describedby={blocked ? "evidence-blocked" : undefined}>
          {pending ? C.submitting : initial.reviewId ? C.update : C.submit}
        </Button>
        <Link
          href={`/shops/${shopSlug}`}
          className={buttonClass("secondary")}
          onClick={(e) => {
            if (dirty.current && !window.confirm(C.leaveConfirm)) e.preventDefault();
          }}
        >
          {C.cancel}
        </Link>
      </div>
    </form>
  );
}
