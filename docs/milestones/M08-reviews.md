# M8 評論與照片影片（12/15 改成免登入）

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。

相關規格：`spec/01-product.md` 核心規則、`spec/02-pages.md` 流程 B、寫評論頁與店家頁評論區、`spec/04-media.md`、`spec/07-security.md` 防惡意攻擊、`docs/sql/0005_open_reviews.sql`。

```text
1. /reviews/new：店名 → 商品種類（下拉）→ 台灣製造等級（下拉，含不確定）→ 文字評論 → 照片影片（選填，最多 3 個、合計 4MB）→ Turnstile。
   帶 ?shop=slug 時店名帶入並鎖定；舊網址 /shops/[slug]/review 轉過來。
2. server action：Turnstile、同 IP 每小時 5 則、看檔頭判斷照片影片類型；用 service role 上傳到 review-media 桶並寫 community_reviews，寫失敗就刪檔。
   店名對得上站上已上架的店（?shop= 或店名完全相同）才填 shop_id。
3. 店家頁評論區：評論數、回報「和標示一樣」的比例（shop_review_stats）、評論列表（照片影片用短效簽名網址）、店家回覆、檢舉。
4. 後台 /admin/reviews 改讀 community_reviews：隱藏、恢復、移除（移除時刪檔）；店家後台回覆改對 community_reviews。
5. 同店 1 小時超過 10 則新評論在後台標「評論暴增」，門檻放 site.ts。
```

驗收：

- [ ] 沒登入也能送出評論，送出後店家頁立刻看得到
- [ ] 前端（anon、會員）不能直接寫 community_reviews，也讀不到 IP 雜湊（資料庫測試）
- [ ] 改副檔名的檔、超過 4MB、超過 3 個都被擋
- [ ] 同一 IP 一小時第 6 則被擋，訊息是中文
- [ ] 店名對不上站上的店時，搜尋「使用者留下」查得到

R2 開通後：評論照片影片改成瀏覽器直傳 R2，加壓縮與去 EXIF（`spec/04-media.md`）。
