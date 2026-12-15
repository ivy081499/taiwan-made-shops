"use client";

import { useEffect, useRef } from "react";

// Cloudflare Turnstile 小工具：表單送出時會多一個 cf-turnstile-response 欄位，伺服器再驗。
// 沒設 NEXT_PUBLIC_TURNSTILE_SITE_KEY 時不顯示（開發環境）；正式環境伺服器會擋沒驗過的請求。
// 用 explicit render：站內換頁再回到表單也會重新出現；resetKey 一變（送出後的結果）就換新的驗證，
// 因為 Turnstile 的驗證結果只能用一次，送出失敗再按一次需要新的。

type TurnstileApi = {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error("turnstile script"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export function Turnstile({ resetKey }: { resetKey?: unknown }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const box = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const firstReset = useRef(true);

  useEffect(() => {
    if (!siteKey) return;
    let gone = false;
    loadScript()
      .then(() => {
        if (gone || !box.current || !window.turnstile) return;
        widgetId.current = window.turnstile.render(box.current, { sitekey: siteKey, language: "zh-tw" });
      })
      .catch(() => {});
    return () => {
      gone = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (firstReset.current) {
      firstReset.current = false;
      return;
    }
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  }, [resetKey]);

  if (!siteKey) return null;
  return <div ref={box} />;
}
