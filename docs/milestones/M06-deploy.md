# M6 部署到 vercel.app（階段 1 完成）

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


相關規格：`spec/08-accounts-costs.md`、`spec/07-security.md`。

```text
1. Vercel 在 M0 已 link。確認環境變數齊全後用 npx vercel deploy --prod 部署，之後 push 到 main 自動部署。
2. 開 Vercel 與 Supabase 的用量通知：能用 CLI 或 API 就自己開，控制台才有的步驟給 Ivy 確切網址與一行說明。
3. 跑 Lighthouse 手機版，修到效能目標。
4. 不買網域；要買之前停下來問 Ivy。
```

驗收：

- [ ] `https://zhichi-taihuo.vercel.app` 可以瀏覽、搜尋、看店家與商品頁
- [ ] Lighthouse 手機 Performance ≥ 85
- [ ] 資安：瀏覽器下載的 JS 裡搜不到 service role key；securityheaders.com 評分 A 以上；npm audit 沒有 high

Gemini：無。
