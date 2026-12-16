"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SubmitDone } from "@/components/ui/SubmitDone";
import { Textarea } from "@/components/ui/Textarea";
import { Turnstile } from "@/components/ui/Turnstile";
import { submitFeedback, type FeedbackState } from "@/lib/actions/feedback";
import { COPY_FEEDBACK } from "@/lib/copy-feedback";
import { compressImage } from "@/lib/media/compress-image";
import {
  FEEDBACK_ACCEPT,
  FEEDBACK_IMAGE_MAX_SIDE,
  FEEDBACK_MAX_BYTES,
  FEEDBACK_MAX_FILES,
  FEEDBACK_MAX_VIDEOS,
} from "@/lib/validation/feedback";

const C = COPY_FEEDBACK;

// 送出前先在瀏覽器檢查檔案數與大小，照片縮小並去 EXIF；伺服器會再檢查一次
async function prepareMedia(files: File[]): Promise<{ files: File[] } | { error: string }> {
  if (files.length > FEEDBACK_MAX_FILES) return { error: C.errors.tooManyFiles };
  if (files.filter((f) => f.type.startsWith("video/")).length > FEEDBACK_MAX_VIDEOS) return { error: C.errors.tooManyVideos };
  if (files.some((f) => !FEEDBACK_ACCEPT.split(",").includes(f.type))) return { error: C.errors.badFileType };
  const out = await Promise.all(files.map((f) => compressImage(f, FEEDBACK_IMAGE_MAX_SIDE)));
  if (out.reduce((n, f) => n + f.size, 0) > FEEDBACK_MAX_BYTES) return { error: C.errors.filesTooBig };
  return { files: out };
}

export function FeedbackForm({ fromPath }: { fromPath: string | null }) {
  const [state, action, pending] = useActionState<FeedbackState, FormData>(submitFeedback, {});
  const [preparing, setPreparing] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const err = state.errors ?? {};
  const mediaMsg = mediaError ?? err.media;

  if (state.ok) {
    return (
      <SubmitDone
        title={C.doneTitle}
        note={C.doneNote}
        primary={fromPath ? { href: fromPath, label: C.backToPage } : null}
        secondary={{ href: "/", label: C.backHome }}
      />
    );
  }

  return (
    // 用 onSubmit 自己送：照片要先處理，出錯時內容要留著
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        const picked = fd.getAll("media").filter((f): f is File => f instanceof File && f.size > 0);
        setMediaError(null);
        setPreparing(true);
        const media = await prepareMedia(picked);
        setPreparing(false);
        if ("error" in media) {
          setMediaError(media.error);
          return;
        }
        fd.delete("media");
        for (const f of media.files) fd.append("media", f);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      noValidate
    >
      {fromPath && (
        <>
          <input type="hidden" name="pagePath" value={fromPath} />
          <p className="text-sm text-text-muted">{C.from(fromPath)}</p>
        </>
      )}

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
          accept={FEEDBACK_ACCEPT}
          onChange={() => setMediaError(null)}
          aria-describedby={mediaMsg ? "f-media-hint f-media-error" : "f-media-hint"}
          aria-invalid={mediaMsg ? true : undefined}
          className="min-h-11 text-sm file:mr-3 file:min-h-11 file:rounded-md file:border file:border-border-strong file:bg-surface file:px-4 file:text-text"
        />
        {mediaMsg && (
          <p id="f-media-error" className="text-sm text-danger">
            {mediaMsg}
          </p>
        )}
      </div>

      <Input
        name="contactEmail"
        type="email"
        label={C.contactEmail}
        hint={C.contactEmailHint}
        autoComplete="email"
        maxLength={254}
        error={err.contactEmail}
      />

      {/* honeypot：真人看不到也跳不到；機器人填了就不存 */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="f-website">{C.honeypot}</label>
        <input id="f-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <Turnstile resetKey={state} />

      {state.message && (
        <p role="alert" className="text-danger">
          {state.message}
        </p>
      )}

      <div>
        <Button type="submit" loading={pending || preparing}>
          {C.submit}
        </Button>
      </div>
    </form>
  );
}
