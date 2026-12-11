"use client";

import { Button, buttonClass } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { EXTERNAL_REL } from "@/lib/validation/url";

export type ShopActionsProps = {
  /** 已經過 safeExternalHref；null 就不顯示「前往官網」 */
  website: string | null;
  shareTitle: string;
};

// 動作列：「前往官網」（另開分頁）、「分享」（手機內建分享；不支援時複製網址）
export function ShopActions({ website, shareTitle }: ShopActionsProps) {
  const toast = useToast();
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.show("已複製網址");
    } catch {
      toast.show("無法複製，請手動複製網址列");
    }
  };

  return (
    <div className="flex flex-wrap gap-3">
      {website && (
        <a href={website} target="_blank" rel={EXTERNAL_REL} className={buttonClass("primary", "md", "flex-1")}>
          前往官網
          <span className="sr-only">（另開分頁）</span>
        </a>
      )}
      <Button variant="secondary" className="flex-1" onClick={share}>
        分享
      </Button>
    </div>
  );
}
