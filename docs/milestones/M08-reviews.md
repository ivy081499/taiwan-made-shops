# M8 評論與照片影片（R2）

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


相關規格：`spec/01-product.md` 核心規則、`spec/02-pages.md` 流程 B 與店家頁評論區、`spec/04-media.md`、`spec/07-security.md` 防惡意攻擊。

```text
1. 確認 M0 的 R2 bucket、API 權杖、帳單提醒都好了；M0 略過的話現在問 Ivy 要不要綁卡啟用 R2（免費額度內 NT$0）。
2. src/lib/storage/：MediaStorage 介面與 r2.ts；server action createUpload、confirmUpload（照 spec/04-media.md）。
3. 評論表單：商品（選填）→ 星等（選完提示放好評區或負評區）→ 我買到的是哪一類 → 內容 → 購買地點時間 → 利害關係 → 照片影片。
   證據規則照 check_review_evidence；送出一律 submit_review()，編輯一律 edit_review()；錯誤碼翻成中文。
4. 店家頁、商品頁評論區：星等分布長條、好評／負評分頁、「已編輯」、作者的編輯與刪除、檢舉。
5. 新帳號冷卻期由資料庫擋（錯誤碼 new_account_cooldown 翻成「新帳號註冊 24 小時後才能寫評論」）；同店 1 小時超過 10 則新評論在後台標「評論暴增」，門檻放 site.ts。
6. Turnstile 加在第一次發文與上傳。
```

驗收：

- [ ] 不附證據選「非台灣製造」被擋，訊息說要附證據
- [ ] 2 星進負評區、3 星進好評區；改設定 `review_bad_max_stars` 後跟著變
- [ ] 同一人再評同店變成編輯，顯示「已編輯」
- [ ] 資安：下載上傳後的照片沒有 GPS；上傳 .html 或改副檔名的檔被擋；超過每日上限被擋；沒拿預簽網址不能上傳

Gemini：評論表單與評論區的說明、提示、錯誤文案值。
