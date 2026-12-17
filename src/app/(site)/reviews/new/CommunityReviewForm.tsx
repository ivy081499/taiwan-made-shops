"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { SubmitDone } from "@/components/ui/SubmitDone";
import { Turnstile } from "@/components/ui/Turnstile";
import { submitCommunityReview, type CommunityReviewState } from "@/lib/actions/community-reviews";
import { COPY_COMMUNITY_REVIEW } from "@/lib/copy-community-review";
import { compressImage } from "@/lib/media/compress-image";
import { MAX_MEDIA_BYTES, MAX_MEDIA_FILES, REPORTED_ORIGINS, type ReportedOrigin } from "@/lib/validation/community-review";

const C = COPY_COMMUNITY_REVIEW;

async function prepareReview(prev: CommunityReviewState, fd: FormData): Promise<CommunityReviewState> {
  const files = fd.getAll("media").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_MEDIA_FILES) return { errors: { media: C.errors.tooManyFiles } };
  const media = await Promise.all(files.map((file) => compressImage(file, 1600)));
  if (media.reduce((sum, file) => sum + file.size, 0) > MAX_MEDIA_BYTES) {
    return { errors: { media: C.errors.filesTooBig } };
  }
  fd.delete("media");
  for (const file of media) fd.append("media", file);
  return submitCommunityReview(prev, fd);
}

type Props = { shop: { slug: string; name: string } | null; categories: { value: string; label: string }[] };

// 欄位順序照 spec/02-pages.md 流程 B：店名 → 商品種類 → 台灣製造等級 → 文字評論 → 照片影片 → Turnstile
export function CommunityReviewForm({ shop, categories }: Props) {
  const [state, action, pending] = useActionState<CommunityReviewState, FormData>(prepareReview, {});
  const err = state.errors ?? {};

  if (state.ok) {
    return (
      <SubmitDone
        title={C.done}
        primary={state.shopSlug ? { href: `/shops/${state.shopSlug}#reviews-title`, label: C.backToShop } : null}
        secondary={{ href: shop ? `/reviews/new?shop=${shop.slug}` : "/reviews/new", label: C.writeAnother }}
      />
    );
  }

  return (
    // 用 onSubmit 自己送：React 的 <form action> 送完會清空表單，出錯時內容要留著
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      noValidate
    >
      {state.message && (
        <p role="alert" className="rounded-md border border-danger bg-danger-surface px-3 py-2 text-danger">
          {state.message}
        </p>
      )}

      {shop ? (
        <>
          <input type="hidden" name="shopSlug" value={shop.slug} />
          <input type="hidden" name="shopName" value={shop.name} />
        </>
      ) : (
        <Input name="shopName" label={C.shopName} hint={C.shopNameHint} required maxLength={80} error={err.shopName} />
      )}

      <Select name="category" label={C.category} placeholder={C.categoryPlaceholder} required options={categories} error={err.category} />

      <Select
        name="reportedOrigin"
        label={C.reportedOrigin}
        hint={C.reportedOriginHint}
        placeholder={C.reportedOriginPlaceholder}
        required
        options={(Object.keys(REPORTED_ORIGINS) as ReportedOrigin[]).map((o) => ({ value: o, label: REPORTED_ORIGINS[o] }))}
        error={err.reportedOrigin}
      />

      <Textarea name="body" label={C.body} hint={C.bodyHint} required minLength={10} maxLength={2000} rows={6} error={err.body} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="f-media" className="text-sm font-medium">
          {C.media}
        </label>
        <p id="f-media-hint" className="text-sm text-text-muted">
          {C.mediaHint}
        </p>
        <input
          id="f-media"
          name="media"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
          aria-describedby={err.media ? "f-media-hint f-media-error" : "f-media-hint"}
          aria-invalid={err.media ? true : undefined}
          className="min-h-11 text-sm file:mr-3 file:min-h-11 file:rounded-md file:border file:border-border-strong file:bg-surface file:px-4 file:text-text"
        />
        {err.media && (
          <p id="f-media-error" className="text-sm text-danger">
            {err.media}
          </p>
        )}
      </div>

      <Turnstile resetKey={state} />

      <div>
        <Button type="submit" loading={pending}>
          {C.submit}
        </Button>
      </div>
    </form>
  );
}
