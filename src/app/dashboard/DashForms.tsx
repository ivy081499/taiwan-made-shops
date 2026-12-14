"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import type { DashState } from "@/lib/actions/dashboard";

// 店家後台共用表單：送出後顯示結果，出錯時欄位不清空
export function DashForm({
  action: fn,
  hidden,
  submit,
  variant = "primary",
  confirm,
  children,
}: {
  action: (p: DashState, fd: FormData) => Promise<DashState>;
  hidden: Record<string, string>;
  submit: string;
  variant?: "primary" | "secondary" | "danger";
  confirm?: string;
  children?: (err: Record<string, string>) => ReactNode;
}) {
  const [state, action, pending] = useActionState<DashState, FormData>(fn, {});
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-3"
      noValidate
    >
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {state.message && <p role="alert" className="text-danger">{state.message}</p>}
      {state.ok && <p role="status" className="text-success">已儲存</p>}
      {children?.(state.errors ?? {})}
      <div>
        <Button type="submit" size="sm" variant={variant} disabled={pending}>{submit}</Button>
      </div>
    </form>
  );
}
