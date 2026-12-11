# 交接：12/11 晚上的進度（給下一個 Claude Code 視窗）

> 檔名照 Ivy 指定。實際上 M1、M2 都已完成並推上 main，這份記的是做到哪、下一步、還沒解決的問題。

## 做到哪

| 項目 | 狀態 | commit |
| --- | --- | --- |
| 規格修正（架構說明、StarBreakdown 位置、README、check:spec 掃 README） | 完成，在 main | ff13cbd |
| M0 起手、GitHub 安全設定（Dependabot、secret scanning、推送防護） | 完成，在 main | 2450d55 |
| M1 基礎建設、主題 B、資安底線 | 完成，在 main（CI 設定檔先放 `.github/pending/ci.yml`，見下方問題） | a51c0a0 |
| M2 建資料表（本機部分） | 完成，在 main；雲端推送等 Supabase 登入 | 3e36cc5 |
| M3～M5 平行開發前的準備 | **做到一半**，在分支 `claude/m3-m5-prep-wip`（WIP） | 本分支 |

### 分支 `claude/m3-m5-prep-wip` 裡有什麼

- 公開頁面搬進 `src/app/(site)/`（照 `spec/00-architecture.md` 資料夾慣例）
- 安裝 `tsx`（M3 匯入腳本用）
- `.gitignore` 加 `/data/raw/`、`/data/cache/`
- `playwright.config.ts` 可用 `PORT` 指定埠號（三個分支平行跑 e2e 時不會互相干擾）
- 還沒跑 typecheck、build、e2e 驗證搬移後的結果

## 下一步

1. 切到 `claude/m3-m5-prep-wip`，跑 `npm run typecheck && npm run build && npx playwright test --trace off`，修好後合回 main（commit 說明開頭寫「檢查結果」）。
2. 在 main 先建好三個里程碑共用的介面，再開分支，避免衝突：
   - `src/lib/copy.ts`：各區（home、search、shop、product、about、legal、政府資料出處原文）的 key 與型別
   - `src/lib/data/products.ts`：`searchProducts`、`getProductBySlug`、`getProductsByShop`（含範例資料備援）
   - `package.json` 加 `import:gov` 指令
3. 用 git worktree 開三個分支平行做（Ivy 12/11 指示），檔案分工：
   - **M3 政府資料匯入**（12/11 深夜更新：由子代理 B 在 worktree `../tms-data` 做，主線不開 M3 分支，見 #7）：只動 `scripts/`、`data/`（匯入腳本、`industry-map.ts`、測試）。`package.json` 的 `import:gov` 已由主線加好。沒有 Supabase 登入前只做到 `--dry-run` 報表；正式匯入要 Ivy 看過報表。
   - **M4 首頁與搜尋**：`src/app/(site)/page.tsx`、`src/app/(site)/search/`、首頁與搜尋的 sections、`ShopCard`、`SearchForm`、`src/lib/validation/search.ts`、`copy.ts` 的 home／search 區。e2e 用 `PORT=3104`。
   - **M5 店家頁、商品頁、靜態頁**：`src/app/(site)/shops/`、`products/`、`about`、`terms`、`privacy`、`sitemap.ts`、`robots.ts`、`SiteHeader`、`SiteFooter`、店家頁 sections、`src/lib/data/` 的標章與連結讀取、`copy.ts` 的 shop／product／about／legal 區。政府資料出處文字放在店家頁產地說明卡與 /about。e2e 用 `PORT=3105`。
   - 子代理一律要求 commit；主視窗自己 `git show` 看 diff、自己跑 check:spec、typecheck、test、build 後再合併、push。
4. M3～M5 完成後，照 HANDOFF 里程碑順序繼續：M6 部署要 Vercel 登入；M7 起依賴關係照各里程碑檔。

## 未解問題（都已寫進 `docs/spec/10-pending.md`，等 Ivy）

- **Supabase 未登入**：建專案、db push 0001、產生資料庫型別、確認網站讀得到雲端測試店家，都卡在這。
- **Vercel 未登入**：M6 部署前需要。
- **Cloudflare 授權缺權限**：要重新 `npx wrangler login`；R2 要不要綁卡由 Ivy 決定。
- **GitHub 缺 workflow 權限**：CI 設定推不上去，要 `gh auth refresh -h github.com -s workflow`，之後把 `.github/pending/ci.yml` 移回 `.github/workflows/`。
- **Gemini CLI 不能用**：個人帳號已不支援。原本給 Gemini 的小工作改由 Claude Code 與子代理做，除非 Ivy 另外設定 API 金鑰。
- e2e 在開發伺服器剛啟動時，首頁 axe 偶爾失敗一次、重跑就過（第一次編譯造成），之後可改用 build 後的伺服器跑 e2e。

## 其他狀態

- Mac 防睡眠：已在背景跑 `caffeinate -dimsu`，不需要時用 `pkill caffeinate` 停掉。
- 原本另一個視窗未存檔的成果，完整備份在 scratchpad 的 `backup-local` 資料夾，版本暫存在 `git stash list` 第一筆（內容已全部合進 M1，確認沒問題後可以刪）。
