"use client";

import Script from "next/script";

// Cloudflare Turnstile 小工具：表單送出時會多一個 cf-turnstile-response 欄位，伺服器再驗。
// 沒設 NEXT_PUBLIC_TURNSTILE_SITE_KEY 時不顯示（開發環境）；正式環境伺服器會擋沒驗過的請求。
export function Turnstile() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
      <div className="cf-turnstile" data-sitekey={siteKey} data-language="zh-tw" />
    </>
  );
}
