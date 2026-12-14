## 資料模型與 SQL

SQL 的正本在 repo 的 `docs/sql/`，本文件不貼原文。四個檔依階段執行，已在 PostgreSQL 16 加上模擬的 Supabase auth／storage 實際跑過；`docs/sql/tests/` 的 `smoke.sql`、`new_rules.sql`、`categories.sql` 會把每條權限規則都試一次（每行註解寫了預期的錯誤；跑法與預期錯誤數見 `docs/sql/tests/README.md`）。每個檔到它的里程碑才複製到 `supabase/migrations/` 並用 `npx supabase db push` 推上去。骨架裡原本的 `0001_shops.sql`、`0002_reviews_and_claims.sql` 從來沒跑過，已刪除。

| 檔案 | 什麼時候跑 | 內容 |
| --- | --- | --- |
| `0001_stage1_shops.sql` | M2 | 會員、店家（角色、確認狀態）、類別、商品、政府標章、網站設定、搜尋函式、社群連結 |
| `0002_stage2_community.sql` | M7 | 同意條款、評論、評論照片影片、上傳紀錄、分數 view、檢舉、處理紀錄、自動隱藏、管理員函式 |
| `0003_stage3_claims.sql` | M11 | 認領（含社群驗證碼欄位）、店家回覆、店家可改的欄位、店家管理商品與連結、驗證徽章 |
| `0004_material_sources.sql` | M13 | 商品或原料來自哪個製造商 |

| 資料表／物件 | 檔 | 用途 |
| --- | --- | --- |
| `profiles`、`public_profiles` | 0001 | 會員（角色 user／shop／admin）；公開只露暱稱與頭像 |
| `site_settings` | 0001 | 全站設定：負評界線 `review_bad_max_stars`（2）、自動隱藏門檻 `report_hide_threshold`（3）、新帳號冷卻 `new_account_review_hours`（24） |
| `categories` | 0001 | 兩層類別，日用品底下 21 個小類 |
| `shops` | 0001 | 店家與製造商：`roles`、四類產地 `origin_levels`、可信度、`confirmed_via`／`confirmed_at`、政府欄位、地圖、狀態（新增一律 `published`；`pending` 只留給管理員暫存） |
| `products` | 0001 | 商品：一個產地類別、可信度、所屬店家、圖片 R2 key、參考價、購買網址 |
| `certifications` | 0001 | 政府 MIT 標章資料，一筆一個通過驗證的產品 |
| `shop_links` | 0001／0003 | 社群與商店連結；`source` 是 owner、admin 或 suggested |
| `terms_acceptances` | 0002 | 同意條款紀錄（時間、版本） |
| `reviews`、`review_media` | 0002 | 評論（一個星等、回報類別、`edited_at`）與照片影片 |
| `media_uploads` | 0002 | R2 上傳紀錄，伺服器寫，證明檔案真的傳上去了 |
| `shop_stats`、`product_stats`（view） | 0002 | 好評數、負評數、5～1 星各幾則、平均星等、回報「和標示一樣」的比例 |
| `reports`、`moderation_actions` | 0002 | 檢舉、處理紀錄（只能新增） |
| `rate_limit_hits` | 0002 | 依 IP 限速的次數（只存雜湊，伺服器寫、管理員讀） |
| `shop_claims`、`shop_replies` | 0003 | 認領申請（文件或社群驗證碼）、店家回覆 |
| `shop_badges` | 0003 | 驗證徽章（種類待定），狀態 pending／active／rejected／revoked |
| `material_sources` | 0004 | 店家標示商品或原料來自哪個製造商，要對方確認 |
| 私人桶 `report-evidence`、`claim-docs`、`badge-evidence`、`material-evidence` | 0002～0004 | Supabase Storage，只放少量私人文件，用短效簽名網址看 |

關鍵設計：

- **寫入一律走資料庫函式**：評論只走 `submit_review()`、`edit_review()`（直接 update 評論的權限已收回）；管理員動作只走 `moderate()`、`resolve_report()`、`review_claim()`、`moderate_reply()`，改狀態和寫處理紀錄在同一個交易完成。
- **欄位保護**：可信度、政府欄位、確認狀態只有管理員或匯入腳本能改；認證店家也改不了（trigger 擋，系統觸發的更新例外）。
- **搜尋**：`search_shops()`、`search_products()` 回傳照排序的 id；參數有關鍵字、類別、縣市、產地類別、可信度、角色（`p_roles`）、排序、座標。預設排序是可信度（`verify_rank` → 回報比例 → 平均星等）。
- **自動隱藏**：`auto_hide_reported_shop` trigger 數同一家店「不同檢舉人、未處理」的檢舉，到門檻就把店家設成隱藏，原因「多人檢舉，待管理員確認」，並記一筆 `auto_hide_shop`（操作者是系統）。
- **R2 上傳證明**：`media_uploaded()` 查 `media_uploads` 裡這個會員、這個 key、狀態 `uploaded` 的紀錄。前端不能寫這張表。
- 中文搜尋：`pg_trgm` 索引對 3 個字以上的查詢有效；1～2 個字用 `ilike` 掃全表，幾千家店內都夠快。

第一個管理員：Ivy 用 Google 登入一次後，在 Supabase SQL Editor 執行 `update public.profiles set role = 'admin' where id = (select id from auth.users where email = '<她的登入信箱>');`。
