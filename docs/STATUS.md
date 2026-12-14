# 現況摘要

> 給下一個接手的人：先讀這份，再讀 `docs/DECISIONS.md`、`docs/spec/10-pending.md`。每次合併後更新本檔。

最後更新：2026-12-14

## 一句話

階段 1 的頁面（首頁、搜尋、店家頁、商品頁、靜態頁）和 M7 登入都在 main；所有雲端步驟（Supabase、Vercel、R2、CI 權限）都卡在 Ivy 登入，網站目前只用範例資料跑。

## 里程碑

| 里程碑 | 狀態 | 在哪 |
| --- | --- | --- |
| M0～M2 | 完成（本機）；雲端 db push 等 Supabase 登入 | main |
| M3 政府資料匯入 | 腳本與 dry-run 報表完成；第 8 點出處文字要補；正式匯入等 Supabase＋Ivy 看報表 | 分支 `claude/m3-gov-import`（worktree `tms-data`） |
| M4、M5 頁面 | 完成 | main（PR #15） |
| M6 部署 | 未開始，等 Vercel 登入 | — |
| M7 登入 | 完成（本機與 e2e 冒煙）；真的登入等 Supabase＋Google／LINE 設定 | main（PR #16） |
| M8 評論與照片影片 | 未開始；照片影片要 R2 授權 | — |
| M9 路人新增店家 | **其實沒開工**：worktree `tms-addshop` 只開了分支，和 main 同一個 commit、沒有改動 | 分支 `claude/m9-add-shop` |
| M10 檢舉與後台 | **其實沒開工**：worktree `tms-admin` 同上 | 分支 `claude/m10-admin` |
| M11、M13 | 未開始（只需本機放 migration，db push 等 Supabase） | — |
| M12 視覺 | 等 Ivy 選風格。main 有兩個候選檔；分支 `m12-visual` 有上一位未提交的另一組三套候選（12/14 已提交保存並推上 GitHub，未合併） | main、`m12-visual` |
| M14 徽章 | 待定，不做 | — |

## 分支與工作區（12/14 盤點）

| 分支 | 和 main 的關係 | 處理 |
| --- | --- | --- |
| `claude/docs-overnight` | 比 main 多 1 個文件 commit＋12/14 規格修正 | 12/14 合進 main |
| `claude/m3-gov-import` | 多 2 個 commit；另有未追蹤的 dry-run 報表 `data/reports/` | 補完後合進 main |
| `claude/m9-add-shop`、`claude/m10-admin` | 和 main 相同 | 在這兩個分支上做 |
| `claude/followups-after-m4m5`、`claude/m3-m5-prep-wip`、`claude/react-19.3.1`、`claude/m7-migration-0002`、`claude/sitemap-data`、`claude/shared-interfaces-and-fixes`、`claude/m12-theme-candidates`、`claude/m4-m5-pages`、`claude/m7-auth` | 都已合進 main | 可刪（沒刪，留給 Ivy 決定） |
| `review` | 審查視窗的紀錄，已合進 main | 不動 |
| `m12-visual` | 落後 main 26 個 commit，多 1 個 WIP commit | 等 Ivy 選風格 |
| dependabot 6 個遠端分支 | 大版本或已被取代 | 不合 |

- `git stash` 有一筆 12/11 的舊備份（內容已合進 M1），沒刪。
- GitHub issue #6（CI 未生效）、#7（M3 由誰做）還開著。

## 卡在 Ivy 的事（細節在 `docs/spec/10-pending.md`）

- Supabase 登入：db push、產生型別、正式匯入政府資料、真的登入測試
- Vercel 登入：M6 部署
- Cloudflare R2 授權與是否綁卡：M8 照片影片
- GitHub workflow 權限：CI 設定檔還放在 `.github/pending/`
- Google／LINE 登入設定

## 已知問題

- 主題 B 有三處顏色對比不到 4.5:1（`m12-visual` 分支的 10-pending 有數字），改版時一起修。
- e2e 剛啟動開發伺服器時首頁 axe 偶爾失敗一次，重跑就過。

## 下一步

照 `docs/STATUS.md` 本表由上往下：M3 收尾 → M9 → M10 → M8（不含 R2 的部分）→ M11 → M13。每次合併前稽核並記到 `docs/review-log.md`。
