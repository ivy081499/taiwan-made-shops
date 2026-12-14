"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { respondMaterialSource } from "@/lib/actions/materials";
import type { DashState } from "@/lib/actions/dashboard";

// 系統外供應商的原料來源：管理員確認或退回（退回要寫原因）
export function MaterialActions({ id }: { id: string }) {
  const [state, action, pending] = useActionState<DashState, FormData>(respondMaterialSource, {});
  if (state.ok) return <p role="status" className="text-success">已處理</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set("decision", ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value ?? "accept");
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="asAdmin" value="1" />
      {state.message && <p role="alert" className="text-danger">{state.message}</p>}
      <Textarea id={`m-note-${id}`} name="note" label="說明（退回必填）" rows={2} maxLength={300} error={state.errors?.note} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" value="accept" disabled={pending}>確認</Button>
        <Button type="submit" size="sm" variant="danger" value="reject" disabled={pending}>退回</Button>
      </div>
    </form>
  );
}
