# M7 登入與會員（階段 2 開始，跑 0002）

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


相關規格：`spec/05-auth-admin.md` 的登入設定、`spec/02-pages.md` 的登入、onboarding、/me。

```text
把 docs/sql/0002 放進 supabase/migrations/，用 npx supabase db push 推上去。然後：
1. 設定 Google 登入與 LINE：Google Cloud Console 與 LINE Developers 的 OAuth 用戶端要用 Ivy 的帳號建，給她確切網址和要填的回呼網址；她貼回 Client ID、Secret 後，Claude Code 用 Supabase Management API 或 CLI 寫進 Auth 設定；LINE 用 custom:line，先試 OIDC，不行改 OAuth2，Email 非必填。
2. 做 /login、/auth/callback（next 只接受站內相對路徑）、/onboarding（暱稱、兩個不預設勾選的同意框，寫 terms_acceptances）。
3. /me：改暱稱、我的評論、我建議的店家、刪除帳號、下載我的資料（JSON）。
4. 把 Ivy 設成管理員（spec/03-data.md 最後一段）。
```

驗收：

- [ ] Google、LINE 都能登入；沒勾條款不能發文（資料庫也擋）
- [ ] 資安：公開頁面看不到任何 Email；cookie 是 HttpOnly、Secure、SameSite=Lax；`next=https://evil.com` 不會被導走；刪帳號後無法再登入
- [ ] 下載我的資料只拿得到自己的

Gemini：登入、onboarding、/me 的文案值。
