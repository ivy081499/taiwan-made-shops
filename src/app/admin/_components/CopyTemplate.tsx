"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { COPY_ADMIN } from "@/lib/copy-admin";

// 信件範本：複製後由 Ivy 用自己的信箱寄（不自動寄信）
export function CopyTemplate({ label, body }: { label: string; body: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(body);
            setDone(true);
          }}
        >
          {done ? COPY_ADMIN.copied : COPY_ADMIN.copy}
        </Button>
      </div>
      <pre className="whitespace-pre-wrap rounded-md bg-surface-muted p-2 text-sm">{body}</pre>
    </div>
  );
}
