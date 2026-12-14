# M3 匯入政府 MIT 資料（種子資料）

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


相關規格：`spec/01-product.md`「政府資料與官方驗證」。種子資料只用政府資料，全部匯入、不存原始整列（12/15，以免費為主）；Ivy 的 101 家清單先不匯入。

```text
寫 scripts/import-gov-mit.ts（tsx 執行，用 service role）：
1. 下載 data.gov.tw/dataset/6027（MIT 微笑標章通過驗證產品）與 80339（臺灣金選）的最新檔案。資料集頁面上的下載網址先列給 Ivy 確認。
2. 每一列寫入 certifications（scheme：6027 是 mit_smile、80339 是 mit_gold），原始整列存 raw，用 (scheme, cert_no, product_model) 去重。
3. 依統編把同一家公司合成一筆 shops：roles = {maker}、origin_levels = {made_in_taiwan}、data_sources = {gov_mit}、company_name、tax_id。
   公司名稱、登記地址用 data.gov.tw/dataset/22197 的公司登記 API 補（registered_address，畫面寫「公司登記地址」）；API 有次數限制就分批並快取到 data/cache/（不進 Git）。
4. 每個產品寫一筆 products，掛在那家製造商下；類別用 scripts/industry-map.ts 把「產業別」對到 categories 的小類，對不到放 other 並在報表列出。
5. 寫完呼叫 sync_shop_verification()：有有效標章的店家與商品變官方驗證、已確認（政府資料）。
6. --dry-run 只檢查不寫入，報表列出：新增幾家、幾個商品、對不到類別的產業別、缺統編的列、過期標章數。
7. 重跑要能更新，不重複新增；slug 用公司名轉拼音或短 id，重複加尾碼。
8. 卡片與 /about 加資料出處文字（spec/01-product.md 有原文）。
```

驗收：

- [ ] `--dry-run` 報表正確，Ivy 看過再正式匯入
- [ ] 正式匯入後筆數和報表一致；再跑一次不會多出資料
- [ ] 抽 5 家，店家頁的標章編號、效期和政府網站一致
- [ ] 資安：腳本只在本機跑，service role key 不進 Git；下載的檔案放 `data/raw/`（加進 .gitignore）

Gemini（Claude Code 先定 zod 結構與類別 slug 型別）：

- 寫 `scripts/industry-map.ts` 對照表初稿（產業別 → 類別 slug），Claude Code 檢查後合併。
- 依 dry-run 報表整理「對不到類別」清單給 Ivy 看。
