# M5 店家頁、商品頁、靜態頁

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


相關規格：`spec/02-pages.md` 的店家頁、商品頁、關於與條款；`spec/07-security.md` 的 SEO。

```text
做 /shops/[slug]、/products/[slug]、/about、/terms、/privacy：
- 照版面 v1 的區塊順序；評論區先顯示「評論功能即將開放」
- 店家頁：產地說明卡（官方驗證時列標章編號與效期）、確認狀態、社群與商店連結（只顯示公開的 shop_links；路人提供的標「未確認」）、地址與「在 Google 地圖開啟」、商品區
- 商品頁：產地類別、可信度、所屬店家卡、參考價、購買連結
- generateMetadata、JSON-LD（店家 LocalBusiness）、revalidate = 300；不存在或沒上架回 404
- sitemap.ts、robots.ts；條款與隱私先放草稿並標示「草稿」
- 外部連結加 rel="nofollow ugc noopener" 並另開分頁
```

驗收：

- [ ] 分享預覽的標題、描述正確；`/sitemap/0.xml～/sitemap/16.xml` 只列上架的店家與商品
- [ ] 隱藏的店家網址回 404
- [ ] 資安：店家介紹裡放 `<script>` 只會顯示成文字

Gemini：`/about`、`/terms`、`/privacy` 三個頁面的內文；店家頁、商品頁文案的值。
