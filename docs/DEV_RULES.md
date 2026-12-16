# 開發基本規範（Ivy 12/16）

> **通用規範見 `~/Desktop/程式/CLAUDE.md`（資深工程師標準）與它匯入的 `~/Desktop/AI_WORKFLOW.md`，所有專案共用。** 本檔只寫支持台貨專屬的做法（指令、位置、現況）；兩邊衝突時以通用規範為準，並回頭改本檔。

每項工作都照做，不用等 Ivy 交代。和 `docs/spec/09-workflow.md`（分工）、`docs/spec/07-security.md`（資安、備份）一起看；衝突時以本檔為準並回頭改那兩份。

## 0. 需求不漏：待辦總表

- Ivy 的每個需求（包含聊天裡順口提的調整）先記進 `docs/BACKLOG.md`，再動手。
- 每一輪工作開始、交付前、對話被壓縮後，都先重讀 `docs/BACKLOG.md`，它是唯一正本，不靠記憶。
- 狀態：待做 → 進行中 → 已完成自測（自測＋自動測試全過）→ 已上線（Ivy 說 OK、部署、正式網站實測）。
- 回報時附上各狀態的數量，讓 Ivy 對得上有沒有漏。

## 1. 版本控管

- 每項功能一條分支 `claude/<主題>`（平行開發時各用自己的 git worktree），從最新 main 開。
- 小步 commit，訊息寫「改了什麼、為什麼」。不直接在 main 上改。
- 合併用 PR，合併前跑完第 4 點的檢查。

## 2. 改動前備份

- **動資料庫結構（migration）或匯入／大量改資料之前**，先跑備份（`npm run backup`），把檔名與位置寫進 `docs/review-log.md` 該輪紀錄。
- **備份位置（Ivy 12/16 指定）**：Ivy 的 Google 雲端硬碟資料夾「支持台貨-資料庫備份」（https://drive.google.com/drive/folders/1cRXGLDiFW2OBsHeWGBltSFxB0A_foZvY）。Mac 上已用 Google 雲端硬碟桌面版同步，路徑 `~/Library/CloudStorage/GoogleDrive-ivy081499@gmail.com/我的雲端硬碟/支持台貨-資料庫備份/`，檔案放這裡就會上傳。
- 每次備份是一個資料夾 `zhichi-taihuo-YYYYMMDD-HHMM/`：`data/` 各表 gzip CSV（`public` 全部表＋`auth.users`、`auth.identities`、`storage.buckets`、`storage.objects`）、`manifest.json`（各表筆數、欄位、migration 版本）、`functions.sql`（線上函式定義）、`migrations/`（結構）。同一天多次就多份，不覆蓋舊的。
- 備份檔含個資（IP 雜湊、Email），只放上面的雲端資料夾，不進 Git、不放其他地方。
- **怎麼備份**：`npm run backup`（`scripts/backup.mjs`）。這台 Mac 沒有 Docker、也沒有 `pg_dump`，所以用 Node 逐表 COPY 匯出；連 Supabase session pooler，在唯讀、同一快照的交易裡讀，密碼讀 `.env.local` 的 `SUPABASE_DB_PASSWORD`，不印出來。約 2 分鐘、25MB。
- **怎麼還原**：先跑還原演練 `npm run restore:test -- <備份資料夾>`（`scripts/restore-test.mjs`）：用 `~/tools/pg` 的 Postgres 17 在暫存資料夾開本機資料庫，套 migrations、寫回各表、逐表比對筆數並試跑搜尋，跑完自動關掉刪掉，不碰正式庫。確定要還原正式庫時**先問 Ivy**，再把需要的表 TRUNCATE 後用 COPY 從 CSV 寫回（只還原需要的表優先）；函式以 `functions.sql` 為準。
- 只改程式、不碰資料庫的工作不用備份資料庫。

## 3. Rollback：每項改動都要寫好怎麼退

在 PR 說明與 `docs/review-log.md` 寫「退回方法」，並且至少驗證一次退得回去。

| 改了什麼 | 怎麼退 | 怎麼驗證 |
| --- | --- | --- |
| 程式 | `git revert <合併 commit>` 開 PR；緊急時 Vercel 退回上一版部署（`vercel rollback`，或控制台把上一版 Promote） | 部署前打 tag `prod-YYYYMMDD-N`；確認上一版部署還在且是 Ready |
| 環境變數、Vercel／Supabase 設定 | 改之前記下舊值（密鑰只記名稱），退回時改回並重新部署 | 改完實測；退回步驟寫在紀錄裡 |
| 資料庫結構 | 每個 migration 附「還原 SQL」（drop／改回）寫在檔尾註解；最後手段用改動前的備份還原 | 先在本機（PGlite 或本機 Postgres）跑一次正向＋還原 |
| 資料匯入 | 匯入腳本可重跑（upsert，不重複新增）；匯入前備份；壞了就用備份還原，或刪掉 `data_sources` 只有 `gov_mit` 的資料後重跑 | 匯入前先 `--dry-run` 看報表 |
| 使用者資料（評論、店家、檢舉） | 只能靠備份還原，所以動到這些資料前一定先備份 | 備份檔先列內容確認不是空的 |

## 4. 測試：交付前必須自己實測＋E2E 通過（12/16）

**完整開發流程（每個需求都照順序走一次，不跳步）：**

| 步驟 | 做什麼 | 產出 |
| --- | --- | --- |
| 1. 記需求 | 寫進 `docs/BACKLOG.md`，狀態「待做」 | 一行需求 |
| 2. 規格 | 改 `docs/spec/` 相關章節，和現有規格、DECISIONS 對一次，有衝突記 `10-pending.md` | 規格改動 |
| 3. 開分支 | 一個需求一條分支（或 worktree），BACKLOG 改「進行中」 | 分支 |
| 4. 先寫測試 | 新功能／修 bug 先寫會失敗的測試（單元、資料庫或 e2e，看改哪一層） | 失敗的測試 |
| 5. 寫程式 | 改到測試通過；動資料庫先備份、migration 附還原 SQL | 通過的測試 |
| 6. 同步改舊測試 | 改到的畫面文字、流程、欄位，搜尋 `tests/` 和 `*.test.ts*` 裡所有提到的地方一起改；刪掉的功能刪測試，不留跳過的 | 測試和程式一致 |
| 7. 全部跑一次 | 下面第 1～4 點全部 | 通過數字 |
| 8. 自己實測 | 下面第 5 點 | 確認畫面 |
| 9. 記錄交付 | review-log 記測了什麼和退回方法；BACKLOG 改「已完成自測」並寫怎麼驗證；回報 Ivy | 回報 |

測試放哪：純函式與驗證 → 同資料夾 `*.test.ts`；元件與表單完成畫面 → `*.test.tsx`（jsdom，伺服器動作用 mock）；資料庫規則與函式 → `tests/db/`；頁面操作 → `tests/e2e/`。會寫進正式資料的操作（真的送出評論、檢舉）不在正式資料庫上按，改用單元測試加範例資料 e2e 驗證。

**不准把沒測過的東西交給 Ivy 測。** 交付（叫 Ivy 看、或說「改好了」）之前，下面全部要過：

1. `npm run check:spec`、`npm run lint`、`npm run typecheck`、`npm test`、`npm run build`。
2. 全部 e2e：`NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= SUPABASE_SERVICE_ROLE_KEY= SUPABASE_URL= npx playwright test --trace off`（範例資料；e2e 用自己的 `.next-e2e` 和 PORT 3100，不會弄壞本機開著的網站）。
3. 新功能或修 bug 要**先寫 e2e 重現**，再修到通過；互動類（勾選、送出、上一頁、清除、手機面板）每種操作都要有一項。
4. 全站巡檢：`npm run smoke:live`（真資料、只瀏覽不寫入，電腦版與手機各跑一輪），全過。
5. 改到畫面就自己用瀏覽器實際操作一次，電腦版和手機寬度都看，確認畫面狀態和資料一致。
6. 在 `docs/review-log.md` 記「測了哪些、通過幾項」。失敗的項目寫原因，偶發失敗要重跑確認。

## 5. 分工隔離

照 `docs/spec/09-workflow.md`「子代理平行開發」：各自 worktree、檔案範圍不重疊、共用元件只一人改、合併前自己看 diff 和跑檢查。

- **工作副本做完立刻收掉（12/16）**：合併後用 `git worktree remove`（或資料夾 `mv` 到 `~/.Trash` 再 `git worktree prune`），`~/Desktop/程式` 底下只留主程式 `taiwan-made-shops`。沒做完的先 commit 推上分支、記進 BACKLOG 再收。每次回報前跑 `git worktree list` 確認沒有殘留。
- 派給 Codex（GPT）的工作同樣各用自己的 worktree 與分支，由 Claude 看差異、跑測試後合併。

## 6. 效能

- 量的是正式網站的速度，不是本機開發模式（開發模式第一次開頁要編譯，本來就慢）。
- 伺服器和資料庫同區（東京 `hnd1`）；同一頁的查詢能同時查就不要排隊；能快取就快取（`revalidate`）。
- 新增查詢先想：會不會每次都查、會不會逾時（匿名查詢 3 秒上限）。

## 7. 基本體驗

搜尋、篩選、排序、清除條件：畫面不閃爍、不跳回頂端，只更新清單區，等待時保留舊結果（`docs/spec/02-pages.md`「搜尋送出」）。

## 8. 部署

- 只在本機改；**部署到正式網站要等 Ivy 說 OK**。
- 部署前打 tag、部署後到正式網站實測；有問題先退回上一版再查。

## 其他照舊

開網頁（背景 `open -g`、不開無痕）、沿用登入、不叫她貼密鑰、免費為主、只問花錢／公開／部署：都已寫進通用規範，這裡不重複。

## 現況（12/16 檢查）

| 項目 | 現況 | 缺什麼 |
| --- | --- | --- |
| 程式碼 | 全部在 GitHub（main 與各分支都已推）；正式網站版本打了 tag `prod-20261215-1` | — |
| 資料庫備份 | Supabase 免費方案沒有自動備份。12/16 第一次完整備份 `zhichi-taihuo-20261216-1516`（25MB）已在 Google 雲端「支持台貨-資料庫備份」；本機還原演練 20 項全過 | 還沒排程，目前手動跑（見 10-pending） |
| 資料庫結構 | `supabase/migrations/` 0001～0006 可重建；0006 的 `search_products` 線上是手動換的最終版，內容以檔案為準 | migration 還沒附還原 SQL（之後新增的都要附） |
| 資料 | 目前只有政府匯入的資料（12/16：會員 0、評論 1、檢舉 0、上傳檔 0），可用 `npm run import:gov -- --write` 重跑重建，流程在 `scripts/README-gov-import.md` | 有使用者資料後一定要有備份 |
| 開發／正式環境分開 | 12/16 已分開：本機與預覽版連開發庫 `zhichi-taihuo-dev`，正式網站連正式庫，e2e 用範例資料（見 `spec/00-architecture.md`「三套環境」） | 開發庫的 Google／LINE 登入沒設（金鑰在正式庫讀不出來），用開發專用 Email 登入 |
| 正式網站 | Vercel 保留歷次部署，可退回上一版 | — |
