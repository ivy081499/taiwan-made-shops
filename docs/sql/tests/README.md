# SQL 測試

`npm test` 會用 PGlite（不需要 Docker）自動跑下面全部步驟並比對錯誤數（`tests/db/sql.test.mjs`、`scripts/sql-runner.mjs`）。手動在 PostgreSQL 16 跑的方法如下。

在 PostgreSQL 16 上依序執行（`-v ON_ERROR_STOP=0`，因為測試會故意觸發錯誤）：

1. `supabase-shim.sql`（只在沒有 Supabase 的純 Postgres 需要，模擬 auth、storage 與角色）
2. `../0001_stage1_shops.sql` → `../0002_stage2_community.sql` → `../0003_stage3_claims.sql` → `../0004_material_sources.sql`（這四個要 `ON_ERROR_STOP=1`，不能有錯）
3. `categories.sql`、`smoke.sql`、`new_rules.sql`

預期的 ERROR 數（每一個都是故意的，行尾註解寫了預期錯誤碼）：

| 檔案 | ERROR 數 |
| --- | --- |
| `categories.sql` | 7 |
| `smoke.sql` | 19 |
| `new_rules.sql` | 11 |

數量不同、或出現註解沒寫到的錯誤，就是規則被改壞了。查詢結果裡的 `t` 都要是 true。
