"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import { COPY_ACCOUNT } from "@/lib/copy-account";

// 登入按鈕：送出後變灰並顯示「前往登入…」，不能重複按
export function ProviderButton({
  label,
  disabled,
  describedBy,
}: {
  label: string;
  disabled: boolean;
  describedBy?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" disabled={disabled || pending} aria-describedby={describedBy}>
      {pending ? COPY_ACCOUNT.login.redirecting : label}
    </Button>
  );
}
