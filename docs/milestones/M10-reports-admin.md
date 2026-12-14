# M10 檢舉與管理後台

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


相關規格：`spec/05-auth-admin.md` 的管理後台、檢舉與下架流程；`spec/07-security.md`。

```text
1. 店家、商品、評論、回覆旁的檢舉；登入者直接寫，未登入由 server action 以 service role 寫入（Turnstile、每 IP 每小時 5 次，次數記在 rate_limit_hits）；due_at 7 個工作天。
2. /admin 全部頁面（照表），所有狀態變更只呼叫 moderate()、resolve_report()，每一步要填說明。
3. 確認店家用 moderate('confirm_shop')；自動隱藏的店家在總覽列出。
4. 總覽的異常數字（今天評論、檢舉、上傳、限速次數）。
5. 通知信件範本（複製按鈕），不自動寄信。
```

驗收：

- [ ] 3 個不同的人檢舉同一家店，店家自動隱藏，總覽看得到
- [ ] 「要求補證據」後評論隱藏、發文者在 /me 看到期限
- [ ] 資安：一般會員開 /admin 看到 404；管理員的 Google 帳號已開兩步驟驗證（Ivy 確認）；處理紀錄改不了也刪不掉

Gemini：/report 階段 1 說明頁；後台空狀態文案值。
