"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { revealReporterEmail, type AdminState } from "@/lib/actions/admin";

// 「顯示聯絡信箱」：按了才讀，伺服器先記一筆處理紀錄
export function RevealEmail({ reportId }: { reportId: string }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(revealReporterEmail, {});
  if (state.email) return <p className="break-all">{state.email}</p>;
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="reportId" value={reportId} />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        顯示聯絡信箱
      </Button>
      {state.message && <span className="text-sm text-text-muted">{state.message}</span>}
    </form>
  );
}
