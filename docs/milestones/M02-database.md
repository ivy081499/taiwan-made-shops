# M2 建資料表（只跑 0001）

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


相關規格：`spec/03-data.md`、`docs/sql/`。

```text
Supabase 專案在 M0 已建好並 link。
1. 確認 supabase/migrations 下沒有舊的 0001_shops.sql、0002_reviews_and_claims.sql（已刪除）。
2. 把 docs/sql/0001 複製到 supabase/migrations/（檔名不變）。這一步只推 0001：先只把 0001 放進 supabase/migrations/，用 npx supabase db push 推上去（0002～0004 留在 docs/sql/，到該里程碑再放進來推）。
3. 產生 TypeScript 型別到 src/lib/database.types.ts，刪掉 lib/types.ts 裡重複的定義。
4. src/lib/data/shops.ts 改從 Supabase 讀；沒設環境變數時用 sample-data 當備援。
5. 把 docs/sql/tests/smoke.sql 裡跟 0001 有關的檢查，改寫成 vitest 整合測試。本機資料庫用 PGlite（WebAssembly 版 PostgreSQL，不需要 Docker）：`tests/db/sql.test.mjs`，`npm test` 會一起跑，也會檢查 docs/sql/tests 三個檔的預期錯誤數。
```

驗收：

- [ ] 0001 跑完沒有錯誤
- [ ] 資安：用 anon key 查 `shops` 只看得到 published；直接 update `shops.origin_verification` 被擋；`media_uploads` 不存在（0002 還沒跑）是正常的
- [ ] 本機網站讀得到 Supabase 裡手動加的一筆測試店家
- [ ] 拔掉環境變數時網站仍顯示範例資料

Gemini：無。
