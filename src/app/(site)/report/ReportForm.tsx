"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { SubmitDone } from "@/components/ui/SubmitDone";
import { Turnstile } from "@/components/ui/Turnstile";
import { submitReport, type ReportState } from "@/lib/actions/report";
import { COPY_REPORT } from "@/lib/copy-report";
import { REPORT_REASONS, type ReportReason } from "@/lib/validation/report";

const C = COPY_REPORT;

export type ReportTarget =
  | { type: "shop"; shopSlug: string; productSlug?: string; label: string }
  | { type: "review"; reviewId: string; shopSlug: string | null; label: string };

// 欄位順序照 spec/02-pages.md「檢舉與更正」；沒登入才要填姓名、Email、經營者勾選與 Turnstile
export function ReportForm({ target, signedIn }: { target: ReportTarget; signedIn: boolean }) {
  const [state, action, pending] = useActionState<ReportState, FormData>(submitReport, {});
  const err = state.errors ?? {};

  // 檢舉評論回到店家的評論區；評論沒掛店家時只給回首頁
  const backHref =
    target.type === "shop" ? `/shops/${target.shopSlug}` : target.shopSlug ? `/shops/${target.shopSlug}#review-${target.reviewId}` : null;

  if (state.ok) {
    return (
      <SubmitDone
        title={C.doneTitle}
        note={C.done}
        primary={backHref ? { href: backHref, label: C.backToShop } : null}
        secondary={{ href: "/", label: C.backHome }}
      />
    );
  }

  return (
    // 用 onSubmit 自己送：React 的 <form action> 送完會清空表單，出錯時說明要重打
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      noValidate
    >
      <p className="font-medium">{target.label}</p>
      <input type="hidden" name="targetType" value={target.type} />
      {target.type === "shop" ? (
        <>
          <input type="hidden" name="shopSlug" value={target.shopSlug} />
          <input type="hidden" name="productSlug" value={target.productSlug ?? ""} />
        </>
      ) : (
        <input type="hidden" name="reviewId" value={target.reviewId} />
      )}

      {state.message && (
        <p role="alert" className="rounded-md border border-danger px-3 py-2 text-danger">
          {state.message}
        </p>
      )}

      <Select
        name="reason"
        label={C.reason}
        placeholder={C.reasonPlaceholder}
        required
        options={(Object.keys(REPORT_REASONS) as ReportReason[]).map((r) => ({ value: r, label: REPORT_REASONS[r] }))}
        error={err.reason}
      />
      <Textarea name="details" label={C.details} hint={C.detailsHint} required maxLength={2000} rows={6} error={err.details} />
      <Input
        name="evidence"
        label={C.evidence}
        hint={C.evidenceHint}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,application/pdf"
        error={err.evidence}
      />

      {!signedIn && (
        <>
          <Input name="reporterName" label={C.reporterName} maxLength={60} autoComplete="name" error={err.reporterName} />
          <Input
            name="reporterEmail"
            label={C.reporterEmail}
            hint={C.reporterEmailHint}
            type="email"
            required
            autoComplete="email"
            error={err.reporterEmail}
          />
          {target.type === "shop" && <Checkbox name="isShopOwner" label={C.isShopOwner} />}
          <Turnstile resetKey={state} />
        </>
      )}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? C.submitting : C.submit}
        </Button>
      </div>
    </form>
  );
}
