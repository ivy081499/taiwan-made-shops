# 現況摘要

> 給下一個接手的人：先讀這份，再讀 `docs/DEV_RULES.md`（開發基本規範，每項工作都照做）、`docs/DECISIONS.md`、`docs/spec/10-pending.md`。每次合併後更新本檔。

最後更新：2026-12-15

## 一句話

階段 1 全部頁面、免登入評論、搜尋資料來源篩選、M7 登入、M9 路人新增店家、M10 檢舉與管理後台、M11 認領、M12 視覺、M13 原料來源都在 main；12/15 已上線：Supabase 免費專案 `zhichi-taihuo`（東京，ref `pjauwxpqfurlxhkcflqc`）跑完 0001～0006，政府資料全部匯入（製造商 2,431、商品 245,946、標章 248,387，資料庫 229MB）；Vercel Hobby 部署在 https://zhichi-taihuo.vercel.app 。12/15 Turnstile 已設（Cloudflare 小工具 `zhichi-taihuo`，只認 zhichi-taihuo.vercel.app；金鑰只放 Vercel Production）。12/15 Google 與 LINE（`custom:line`）登入已接上：Ivy 在 Supabase 填金鑰，Supabase 登入網址已設，Vercel `AUTH_PROVIDERS=google,line`；正式網站按鈕實測會導到 Google、LINE 登入頁。還沒做：Ivy 本人登入一次走完、Google 應用程式發布、管理員帳號（Ivy 登入後設）。

## 里程碑

| 里程碑 | 狀態 | 在哪 |
| --- | --- | --- |
| M0～M2 | 完成（本機）；雲端 db push 等 Supabase 登入 | main |
| M3 政府資料匯入 | 腳本、dry-run 報表、出處文字完成；12/15 定案全部匯入、只存必要欄位（實測約 212MB，免費額度內），12/15 已正式匯入（229MB） | main（PR #18、#27、#28） |
| M4、M5 頁面 | 完成 | main（PR #15） |
| M6 部署 | 12/15 用 Vercel CLI 部署到 zhichi-taihuo.vercel.app（Hobby）；環境變數放 Supabase 網址與金鑰、網站網址 | Vercel |
| M7 登入 | 完成（本機與 e2e 冒煙）；真的登入等 Supabase＋Google／LINE 設定 | main（PR #16） |
| M8 評論與照片影片 | 12/15 改成免登入：店名、商品種類、等級（含不確定）、文字、照片影片選填（先放 Supabase 私人桶）；沒有星等；0005 已放進 migrations，db push 等 Supabase | main（PR #22、#26） |
| 搜尋資料來源 | 12/15 完成：可篩政府匯入／使用者留下，同一頁列使用者留下的評論 | main（PR #26） |
| M9 路人新增店家 | 完成（本機與 e2e 冒煙）；真的寫入等 Supabase | main（PR #19） |
| M10 檢舉與後台 | 完成（本機、資料庫規則測試、e2e 冒煙）；真的操作等 Supabase；管理員 Google 兩步驟驗證要 Ivy 開 | main（PR #20） |
| M11 認領、回覆、店家後台 | 完成（本機、資料庫規則測試、e2e 冒煙）；0003 已放進 migrations，db push 等 Supabase；頁首補上登入與帳號選單 | main（PR #23） |
| M13 原料與製造來源 | 完成（店家後台新增、對方確認才公開、後台總覽；db push 等 Supabase） | main（PR #24） |
| M12 視覺 | 完成：正式主題「藍染」（明體標題、藍染主視覺、產地卡、等級刻度）；舊主題 B 與候選檔留著沒用到 | main（PR #25） |
| M14 徽章 | 待定，不做 | — |

## 12/14 深夜改了哪些規格（新決定取代舊內容）

- 開工前一致性檢查：能照決策紀錄或 SQL 判斷的衝突直接改正，不再停下來等；只有 Ivy 才能決定的事記進 10-pending。
- 後台商品隱藏、恢復與確認路人連結改走 `moderate()`（0002 加了對應動作）。
- 匿名檢舉的 IP 限速次數記在資料庫 `rate_limit_hits`（只存 IP 雜湊）；匿名檢舉由表單的 server action 寫入。
- 後台「顯示聯絡信箱」記一筆 `reveal_email` 處理紀錄。
- 檢舉證據檔合計 4MB（Vercel 請求上限），記在 10-pending。
- `docs/spec/00-architecture.md` 的「骨架現況」舊段落刪掉，改指到本檔；`HANDOFF-M1-WIP.md` 舊內容已完成，只留一行指引。

## 分支與工作區

| 分支／工作區 | 狀態 | 處理 |
| --- | --- | --- |
| `claude/m3-gov-import`（`tms-data`）、`claude/m9-add-shop`（`tms-addshop`）、`claude/m10-admin`（`tms-admin`） | 都已合進 main | 可刪（沒刪，留給 Ivy 決定） |
| `claude/followups-after-m4m5`、`claude/m3-m5-prep-wip`、`claude/react-19.3.1`、`claude/m7-migration-0002`、`claude/sitemap-data`、`claude/shared-interfaces-and-fixes`、`claude/m12-theme-candidates`、`claude/m4-m5-pages`、`claude/m7-auth`、`claude/docs-overnight` | 都已合進 main | 可刪（沒刪） |
| `review` | 審查視窗的紀錄，已合進 main | 不動 |
| `m12-visual` | 落後 main，多 1 個 WIP commit | 已被藍染取代，可刪（沒刪） |
| dependabot 6 個遠端分支 | 大版本或已被取代 | 不合 |

- `git stash` 有一筆 12/11 的舊備份（內容已合進 M1），沒刪。
- GitHub issue #6（CI 未生效）、#7（M3 由誰做）還開著。

## 卡在 Ivy 的事（細節在 `docs/spec/10-pending.md`）

- 照片影片：以免費為主，先用 Supabase 私人桶，不開 R2（要綁卡）
- GitHub workflow 權限：CI 設定檔還放在 `.github/pending/`
- Google 應用程式按「發布」；本人登入一次；管理員 Google 帳號開兩步驟驗證

## 已知問題

- 商品搜尋：1 個字的冷門關鍵字約 1.5～2 秒（三字組索引用不上）；總數最多數到 1000，畫面顯示「1000 件以上」。細節見 0006 註解。
- 匯入腳本最後的 `sync_shop_verification()` 經 API 會超過 8 秒上限；資料已寫入，改用 CLI 跑（錯誤訊息有指令）。

- e2e 剛啟動開發伺服器時，首頁 Tab 或 axe 測試偶爾失敗一次，重跑就過。

## 下一步

Ivy 登入一次 → 設管理員 → 實測新增店家。每次合併前稽核並記到 `docs/review-log.md`。
