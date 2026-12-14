"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { moderateAction, resolveReportAction, reviewClaimAction, revokeClaimAction, type AdminState } from "@/lib/actions/admin";
import { COPY_ADMIN } from "@/lib/copy-admin";
import { EVIDENCE_DUE_DAYS } from "@/lib/site";

type Props = {
  fn: keyof typeof FNS;
  label: string;
  hidden: Record<string, string>;
  variant?: "primary" | "secondary" | "danger";
  dueDays?: boolean;
};

const FNS = { moderate: moderateAction, resolve: resolveReportAction, claim: reviewClaimAction, revoke: revokeClaimAction };

// 一個動作按鈕：點開後填說明再送出（每一步都要填說明，spec/05-auth-admin.md）
export function ActionForm({ fn, label, hidden, variant = "secondary", dueDays }: Props) {
  const [state, action, pending] = useActionState<AdminState, FormData>(
    FNS[fn],
    {},
  );
  const id = `${label}-${Object.values(hidden).join("-")}`.replace(/[^a-zA-Z0-9-]/g, "");
  return (
    <details className="rounded-md border border-border p-2 [&[open]]:bg-surface-muted">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium">{label}</summary>
      {state.ok ? (
        <p role="status" className="py-2 text-success">
          {COPY_ADMIN.saved}
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => action(fd));
          }}
          className="mt-2 flex flex-col gap-2"
        >
          {Object.entries(hidden).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          {state.message && (
            <p role="alert" className="text-danger">
              {state.message}
            </p>
          )}
          <Textarea id={`note-${id}`} name="note" label={COPY_ADMIN.noteLabel} rows={2} maxLength={500} required error={state.errors?.note} />
          {dueDays && (
            <Input
              id={`due-${id}`}
              name="dueDays"
              label="補證據期限（天）"
              type="number"
              min={1}
              max={30}
              defaultValue={EVIDENCE_DUE_DAYS}
              error={state.errors?.dueDays}
            />
          )}
          <div>
            <Button type="submit" variant={variant} size="sm" disabled={pending}>
              {label}
            </Button>
          </div>
        </form>
      )}
    </details>
  );
}
