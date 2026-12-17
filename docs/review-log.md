# 審查紀錄

review 視窗（唯讀審查）每輪結果。問題細節在對應的 issue／PR 留言。

## 2026-12-11 第 1 輪

| 對象 | commit | 結果 | 要修的視窗 |
| --- | --- | --- | --- |
| main（M0 文件） | 2450d55 | 通過（check:spec、lint、build） | — |
| main（M1） | a51c0a0 | 有問題：audit high（postcss）、外部連結 rel 少 ugc 且沒驗 https、直接推 main 沒走 PR、CI 未生效 → #6 | A |
| PR #1 next 16 | dependabot | 不建議合：大版本違反「Next.js 15」 | A |
| PR #2 typescript 7 | dependabot | 不能合：tsc、build、lint 失敗 | A |
| PR #3 react 19.3.1 | dependabot | 不能合：react／react-dom 版本不一致，build 失敗 | A |
| PR #4 eslint-config-next 16 | dependabot | 不能合：lint 失敗，且是大版本 | A |
| PR #5 @types/node 26 | dependabot | 檢查都過；建議維持 22.x 對齊 CI | A |

衝突檢查：目前只有 main 與 dependabot 分支；5 個 dependabot PR 都改 package.json／lockfile，和 a51c0a0 衝突，要 rebase。視窗 B（M12）尚未推分支。

## 2026-12-11 第 2 輪

| 對象 | commit | 結果 | 要修的視窗 |
| --- | --- | --- | --- |
| main（M2） | 3e36cc5 | 檢查全過（spec、tokens、lint、typecheck、test、build）；rel 已補 ugc。仍待修：網址沒驗 https、audit high、CI 未生效 → #6 | A |
| 分支 claude/m3-m5-prep-wip | 519499d | 通過（含 e2e 16 項）；typecheck 要在 build 後跑 | A（可合併） |

衝突檢查：視窗 B 改做 M3（`scripts/`、`data/`），和 HANDOFF-M1-WIP 寫的新 Code A 要做 M3 撞到。審查視窗判斷 M3 歸 B，套件與設定只由 A 改 → #7，已記進 `docs/spec/10-pending.md`。

審查視窗自己的判斷（Ivy 指示整晚不跳出問人）：dependabot 大版本不合、audit high 先用 overrides，都記在 10-pending 等 Ivy 確認。

## 2026-12-14 第 3 輪（接手主線自審）

| 對象 | commit | 結果 | 備註 |
| --- | --- | --- | --- |
| main（規格一致性、STATUS） | PR #17 | 通過（check:spec、lint） | 5 處規格衝突已照 DECISIONS／SQL 修正 |
| 分支 claude/m3-gov-import | 本輪合併 | 通過（check:spec、lint、test 199、build、typecheck；dry-run 重跑筆數一致） | 稽核：`--write` 沒有金鑰就拒絕、必須明確指定 `--dry-run` 或 `--write`；下載與快取在 .gitignore；正式匯入範圍（全部或只匯有效）等 Ivy |

## 2026-12-14 第 4 輪（M9、M10 合併前自審）

| 對象 | commit | 結果 | 備註 |
| --- | --- | --- | --- |
| 分支 claude/m9-add-shop | PR #19 | 通過（check:spec、lint、typecheck、test 216、build、e2e） | 稽核：寫入只用登入 client，RLS 與每天 5 家限制是最後一道關；路人官網改存成未確認連結；http 與非官方網域被擋 |
| 分支 claude/m10-admin | PR #20 | 通過（check:spec、check:tokens、lint、typecheck、test 230、build、e2e） | 稽核：後台 middleware 與頁面兩道關回 404；每個 action 重新確認管理員；證據檔看檔頭；處理紀錄改不了刪不掉（資料庫測試）；IP 只存雜湊 |
| 分支 claude/m8-reviews | PR #22 | 通過（check:spec、check:tokens、lint、typecheck、test 234、build、e2e 98） | 稽核：送出與編輯只走 submit_review／edit_review；證據規則前端與資料庫同一套；第一次發文過 Turnstile；評論純文字顯示 |
| 分支 claude/m11-claims | PR #23 | 通過（check:spec、check:tokens、lint、typecheck、test 249、build、e2e 104） | 稽核：驗證碼與抓貼文只由伺服器寫；抓網址限同網域、擋內網 IP、不跟轉址、8 秒、1MB；店家改不了可信度與確認狀態、刪不掉評論（資料庫測試）；撤銷認領留紀錄 |
| 分支 claude/m13-materials | PR #24 | 通過（check:spec、check:tokens、lint、typecheck、test 252、build、e2e 104） | 稽核：只有認領店家能替自己的店新增；對方店家確認前路人看不到（資料庫測試）；確認只能由被標的店家做 |
| 分支 claude/m12-visual-redesign | PR #25 | 通過（check:spec、check:tokens、lint、typecheck、test 252、build、e2e 104） | 稽核：顏色全走 tokens；小字對比都在 4.5:1 以上；手機與桌機截圖看過；明體改自帶字檔，避免打包抓 Google 字型失敗 |

## 2026-12-15 第 5 輪（免登入評論、搜尋資料來源）

| 對象 | commit | 結果 | 備註 |
| --- | --- | --- | --- |
| 分支 claude/open-reviews-search | PR #26 | 通過（check:spec、check:tokens、lint、typecheck、test 259、build、e2e 114） | 開工前一致性檢查：新需求和 12/11 的登入才能評、一帳號一店一評、必附證據、星等分區衝突，已照 Ivy 12/15 指示改 DECISIONS 與規格並清掉舊說法。稽核：前端不能寫評論也讀不到 IP 雜湊（資料庫測試）；每則過 Turnstile、同 IP 每小時 5 則；照片影片看檔頭判斷、合計 4MB；移除評論時刪檔；隱私權頁改成照片不去 EXIF 的實話 |

## 12/15 第 6 輪：以免費為主
- 政府資料改成預設只匯有效標章（約 3.1 萬筆、611 家），正式寫入全部會被擋；DECISIONS 新增「整個專案以免費為主」並取代 12/14 全部匯入。
- 檢查：check:spec、lint、typecheck、test 259 通過；`--write --all` 確認被擋。

## 12/15 第 7 輪：全部匯入、只存必要欄位
- 本機 PGlite 實測全量：含原始整列約 298MB，不存原始整列約 212MB（製造商 2,431、商品 245,946、標章 248,387）。
- Ivy 定案全部匯入；匯入腳本預設全部、`raw` 寫 `{}`，`--valid-only` 保留為選項。

## 12/15 第 8 輪：上線與搜尋效能（0006）
- 建 Supabase 免費專案、db push 0001～0005、全部匯入政府資料（229MB）、Vercel 正式部署。
- 實測訪客搜尋商品 18～106 秒超時。原因：讀取規則每列重算 is_admin()；讀取規則底下 ilike 不能用索引；SQL 函式通用計畫無法用排序索引；count(*) over () 數完全部。
- 0006：讀取規則包 (select …)、補時間與可信度排序索引、search_products 改 plpgsql 動態 SQL＋security definer（只回已上架 id）、總數最多 1000。實測常見查詢 0.2～0.4 秒，1 個字冷門詞 1.5～2 秒。
- 線上資料庫的 search_products 已手動換成 0006 最終版（migration 紀錄是 0006 初版，內容以檔案為準）。

## 12/15 第 9 輪：Turnstile 上線（PR #30）
- 開工前一致性檢查：架構與資安規格還寫照片走 R2 預簽、登入才能上傳、照片去 EXIF，和 12/15 決策衝突，已改並記在 10-pending。
- 用 Cloudflare CLI 授權建 Turnstile 小工具（免費，只認正式網域）；金鑰只進 Vercel Production，沒進 Git；用驗證服務確認 secret 有效。
- 稽核：舊元件靠自動掃描，站內換頁回到表單不會出現、送出失敗後舊驗證不能再用；改成明確渲染並在送出後重設。
- 檢查：lint、typecheck、test 通過。

## 12/15 第 10 輪：sitemap 逾時（PR #31）
- 部署時 /sitemap.xml 預先產生失敗：商品依 updated_at 排 24 萬筆，超過匿名 3 秒上限。改依 created_at 排（有索引），實測 0.6 秒。
- 另外注意：Supabase API 一次最多回 1000 列，sitemap 實際只列最新 1000 個商品（原本就是這樣），之後要分多個 sitemap。

## 12/16 第 11 輪：篩選面板、搜尋不閃爍、伺服器移到東京（分支 claude/filter-panel）
- 一致性檢查：搜尋頁規格的「桌機左側欄、手機底部抽屜」和 Ivy 12/16 新要求衝突，已改 DECISIONS 與規格。
- 共用篩選面板套到前台搜尋與後台店家、商品、評論、會員；搜尋送出改成只更新清單區，實測不重載、捲動位置保留、清除後欄位重設。
- 實測正式網站：伺服器在美東、資料庫在東京，搜尋 1.2～2.5 秒；未上線的東京版本約 0.5 秒。首頁本來就有快取（LCP 約 0.6 秒）。
- 檢查：check:spec、lint、typecheck、test 260、e2e 116（範例資料）通過。
- 退回方法：程式 `git revert` 這次的合併 commit；部署後有問題就把 Vercel 退回 tag `prod-20261215-1` 那版部署。伺服器區域只在 `vercel.json`，刪掉就回美東。不動資料庫，不需備份。

## 12/16 第 12 輪：搜尋勾選不同步 bug（分支 claude/filter-panel）
- Ivy 測到：取消勾選後框還勾著，清單卻更新。原因：欄位是不受控的預設值，使用者點過之後瀏覽器不照新的預設值改。改成伺服器給的條件一變就重新掛上欄位，並把焦點放回原欄位；篩選改用 push 進瀏覽紀錄，上一頁、下一頁會跟著條件走。
- 另外查到：e2e 的開發伺服器和本機網站共用 `.next`，跑測試會把本機網站弄壞（登入頁 500）。e2e 改用自己的 `.next-e2e` 和預設 PORT 3100。
- 新增 `tests/e2e/filters.spec.ts`（11 項：勾、取消、多選、重新整理、上一頁下一頁、清除、移除單一條件、單選、下拉、排序、關鍵字、連點、焦點與捲動、展開收合、商品模式、手機面板）連跑 3 次全過；全部 e2e 127 項通過（首頁 Tab 測試第一次啟動偶發失敗一次，重跑過）。
- 新增 `scripts/smoke-live.mjs` 全站巡檢（真資料、只瀏覽）：電腦版與手機各 17 項，34／34 通過。
- 退回方法：`git revert` 這輪 commit；不動資料庫。

## 12/16 第 13 輪：資料庫備份與還原演練
- Ivy 同意安裝 Postgres 17（`~/tools/pg`），但套件沒有 `pg_dump`，Supabase CLI 匯出要 Docker（沒有），改寫 `scripts/backup.mjs`：唯讀交易、逐表 COPY 成 gzip CSV＋manifest＋函式定義＋migrations。
- 第一次正式備份 `zhichi-taihuo-20261216-1516`（25MB），放 Google 雲端「支持台貨-資料庫備份」。
- `scripts/restore-test.mjs` 在本機暫存資料庫還原：20 項（各表筆數、搜尋函式）全過。過程中發現逐表 TRUNCATE CASCADE 會清掉先寫入的表，改成先一次清空再寫入。
- 退回方法：工具只讀正式庫、不寫入；刪掉兩支腳本和 pg 開發套件即可退回。

## 12/16 第 14 輪：檢舉完成頁「回到店家頁」（BACKLOG #16）
- 檢舉與評論完成畫面改用同一張卡片；檢舉評論時回到該則評論所在的店家頁，評論沒對到店家就只給回首頁。
- 檢查：單元 264、e2e 127、build 通過；本機真資料開檢舉頁 PC／手機正常（沒按真的送出，避免寫進正式資料）。
- 退回方法：`git revert` 該 commit；不動資料庫。

## 12/16 第 15 輪：網站建議（BACKLOG #9）
- 規劃在 `docs/plans/20261216-site-feedback.md`；migration 0007（資料表＋私人桶＋只給管理員的權限，檔尾附還原 SQL）。
- Codex（GPT）中途接手過一段：補了後台錯誤處理、action 單元測試、e2e、隱私權頁說明、CSP 讓後台能播影片；已逐一看過差異，和規格一致、沒有衝突。
- 檢查：check:spec、lint、typecheck、單元＋資料庫 282、build、e2e 130 通過（另修一個手機篩選寬度差小數點的偶發失敗）。
- 沒做：正式資料庫還沒套 0007（要部署時一起套，先備份）；後台頁要 Ivy 登入成管理員後才能實測。
- 退回方法：`git revert`；資料庫照 0007 檔尾還原 SQL（本機演練過）。

## 12/16 第 16 輪：整理工作副本、規範改成共用
- 8 個工作副本（tms-addshop、admin、auth、data、pages、review、dev-rules、visual）都沒有未提交改動、分支都已推上 GitHub；前 6 個已在 main，dev-rules 合併進 claude/site-feedback；visual 是 M12 候選主題的 WIP（分支 m12-visual 保留，未合併）。資料夾全部移到垃圾桶並清掉 git 紀錄，現在只剩主程式。
- 通用規範寫進 `~/Desktop/程式/CLAUDE.md` 開頭（資深工程師標準、環境分開、省用量）；本專案 DEV_RULES 改成只留專屬內容。
- 退回方法：工作副本可從垃圾桶拿回，或 `git worktree add ../tms-x <分支>` 重建。

## 12/16 第 17 輪：開發環境和正式環境分開（BACKLOG #17）
- 規劃在 `docs/plans/20261216-dev-environment.md`。新開免費 Supabase 專案 `zhichi-taihuo-dev`（東京），套 0001～0007 並補 migration 紀錄，匯入有效標章子集（610 家、30,272 商品）；登入設定只允許回本機。
- 本機 `.env.development.local` 改連開發庫，Vercel Preview 環境變數也指向開發庫；正式只留 Production。登入：開發庫讀不到正式庫的 Google／LINE 金鑰，加了開發專用 Email 登入連結（`NODE_ENV=production` 時程式上一定關閉，有單元測試）。
- 自測（無頭瀏覽器、開發庫）：PC／手機首頁、搜尋、網站建議送出、登入頁 10 項；後台建議頁、標處理、刪除 4 項；同 IP 第 4 則被限速擋下（符合規格）。全部單元 284、e2e 131 通過。正式庫筆數（店家 2,431、評論 1、會員 0）沒變。
- 注意：開發庫的金鑰在本次工作紀錄裡出現過一次（只有開發庫、資料是公開政府資料）；要換可在 Supabase 後台重設。
- 退回方法：刪掉 `.env.development.local` 裡開發庫那幾行、移除 Vercel Preview 那 4 個變數即回原狀；開發庫可直接刪除，不影響正式。

## 2026-12-17 免登入評論照片隱私

- 計畫：沿用網站建議的壓縮與清除函式，避免兩套規則分歧。瀏覽器無法重壓時由伺服器把關，解析失敗整批拒收。只影響新送出的評論照片，影片及舊檔不變。同步表單、隱私權與規格。
- 驗收：模擬儲存檢查位元組與拒收，跑 lint、型別、Vitest、桌機與手機評論流程。
- 退回：將本輪變更的既有檔案還原至 9d73ee5，移走新增的 community-reviews.test.ts。已移除的拍攝資訊無法復原。
- 結果：lint、typecheck 通過，Vitest 使用 --configLoader runner --no-cache 避開共用套件目錄寫入限制，286 項全過。沙盒禁止監聽 3110，評論 E2E 未執行。

## 12/17 第 18 輪：補齊 sitemap 商品
- 主負責人正式庫實測匿名上限 3 秒，商品 count(exact) 3.8 秒（500）、offset 24 萬 3.3 秒均逾時。按 id 續讀每次 0.4～0.6 秒。
- 固定 17 片，第 0 片含固定頁及 2,431 家店，第 1～16 片按商品 UUID 首碼 0～f 分組，每片約 1.5 萬筆。每批 1,000 筆。Next 15 metadata loader 將 id 加 .xml，robots 列出 /sitemap/0.xml 至 /sitemap/16.xml。
- 驗收：lint、tsc、Vitest 28 檔 288 項通過（--configLoader runner --no-cache）。清空 Supabase 設定，使用快取字型建置成功，逐片解析 XML 及核對 robots 通過。沙盒開埠 EPERM，E2E 交主負責人。回退見 docs/plans/20261217-sitemap.md。

## 2026-12-17 我的登入方式（#22）
- 本人連結 Google／LINE，回呼固定回帳號頁，已占用時提示。解除前重查本人身分及另一種登入方式是否可用。
- lint、型別、Vitest 294 項（--configLoader runner）、清空 Supabase 的 .next-codex-link 建置通過。沙盒無法下載字型，以本機既有 Noto Sans TC 快取提供 Next 字型回應。禁止開埠，tests/e2e/auth.spec.ts 的 /me 導向待主負責人驗證，未連雲端。
- 退回時將本輪既有檔案還原至 fd62f0e，移走新增的 identity.ts、identity.test.ts 和規劃。保留已連結身分，無資料遷移。

## 2026-12-17 第 19 輪：登入後頁首顯示未登入（Ivy 回報）
- 原因：登入 cookie 依資安規格設 HttpOnly，頁首卻用瀏覽器端 Supabase 讀登入狀態，永遠讀不到，所有人都看到「登入」。頁首只在第一次載入讀一次，換頁也不會更新。
- 修法：新增 /auth/me（不快取）由伺服器回暱稱與角色；頁首每次換頁重問。頁面仍維持靜態快取。其他用瀏覽器端讀登入的地方：無（全站只有頁首）。
- 驗收：lint、型別、Vitest 301 項、e2e 133 過（新增頁首換頁更新測試，桌機＋手機各跑兩次）。開發庫用臨時帳號走「登入→設暱稱→回首頁→重新整理→換頁」桌機、手機 14 項全過，臨時帳號已刪。
- 退回：還原頁首元件，移走 /auth/me 與其測試。不動資料。

## 2026-12-17 第 20 輪：點類別到結果太慢（Ivy 回報）
- 實測正式站 /search?category=… 完整回應 1.9～4.3 秒；正式站是 12/16 14:51 部署，伺服器還在美東（`x-vercel-id` 顯示 iad1），每次查東京資料庫都跨太平洋。
- 伺服器改東京（vercel.json hnd1）已在分支內、尚未上正式。本機（台灣連東京，近似東京伺服器）同頁 0.33～0.85 秒；資料庫查詢本身 0.14～0.4 秒（含台灣網路）。
- 結論：主因是伺服器區域，上線東京版即可；不另派 GPT 做查詢優化，上線後再量，若仍超過 1 秒再處理。

## 2026-12-17 第 21 輪 #26 搜尋頁速度
- 東京預覽手機仍需 1.0～1.3 秒，依新實測修正上一輪結論。無連線設定，使用暫時 Vitest 以合成資料執行 middleware 和 SearchPage，每次外部操作模擬 50 ms，已移除計時。
- 修改前共 212 ms。驗證 51，類別、店家搜尋、社群搜尋各 51 並行，店家明細 51、社群店家網址 52 並行，最後評論數 51。店家 slug 篩選只在指定店家的商品搜尋才查。
- 修改後共 105 ms。類別 50、店家搜尋 51、社群搜尋 51 並行，接著店家明細 50、評論數 50、社群店家網址 51 並行。匿名本來就可能沒有驗證往返，此時估省一趟，登入時估省兩趟。此數字不含手機網路、渲染或東京服務延遲。
- 依 @supabase/ssr 0.12.7 createServerClient 原始碼，首次讀取 session 才觸發續期。首頁與搜尋 GET/HEAD 交給頁首 /auth/me 更新，其他請求照舊。首頁及搜尋類別每 300 秒重新驗證，保留表單即時驗證、搜尋即時讀取與 Link 預設行為，避免批量預抓。
- lint、型別、311 項測試通過。127.0.0.1:3218 禁止監聽，交 Claude 驗證桌機與手機篩選、登入續期、暱稱、登出、會員及管理權限，並量東京點擊到結果。回退取 e3919f0 原程式，無資料變更。

## 2026-12-17 第 21 輪：搜尋頁速度（Ivy：3～4 秒太久）
- 量測（手機模擬，從台灣，點首頁「毛巾」到結果出現）：正式站（美東）2.8～4.0 秒 → 測試站（東京）1.0～1.3 秒 → 加 GPT 的伺服器優化後 0.9～1.5 秒（資料往返 0.47 秒＋畫面 0.4 秒）→ 首頁類別預先載入後 0.10～0.13 秒。
- 改法（GPT 實作）：公開頁不等登入驗證、評論數與店家同時查、類別快取 5 分鐘、首頁類別連結預先載入。
- 失誤：預載那次合併時，我用分號串指令，2 個新測試失敗仍照樣合併、部署到測試站。只影響測試站。之後測試和合併用 && 串，失敗就停。預載測試在開發模式不會過，已移除，改在測試站實測。
