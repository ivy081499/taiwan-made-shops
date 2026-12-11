## 分工與防衝突

Ivy 12/11 決定：Mac 上的 Claude Code 當主導，由 Claude Code 自己用 Gemini CLI（`gemini -p "…"`）把簡單、獨立的小工作派給 Gemini。難開發、跨模組、容易衝突的事一律不給 Gemini。各里程碑可派給 Gemini 的子任務寫在各里程碑檔裡。

### 誰負責哪些範圍

| 範圍 | 路徑 | 誰 |
| --- | --- | --- |
| 資料表、Supabase 函式、RLS | `supabase/`、`docs/sql/` | 只有 Claude Code |
| 登入、權限、middleware | `src/lib/auth/`、`middleware.ts`、`src/app/auth/` | 只有 Claude Code |
| 資料層與動作 | `src/lib/data/`、`src/lib/actions/`、`src/lib/storage/`、`src/lib/supabase/` | 只有 Claude Code |
| 型別與 zod schema | `src/lib/validation/`、`src/types/`、`src/lib/database.types.ts` | 只有 Claude Code |
| 共用元件與 tokens | `src/components/ui/`、`src/styles/` | 只有 Claude Code（M12 開放指定的主題檔） |
| 區塊元件 | `src/components/sections/` | Claude Code；props 型別定好後，純顯示的區塊可派 Gemini |
| 路由與版型 | `src/app/**/layout.tsx`、新增或改名路由 | 只有 Claude Code |
| 套件與設定 | `package.json`、lockfile、`next.config.*`、`.env*`、CI | 只有 Claude Code |
| 規格文件 | `docs/` | 只有 Claude Code，改完要更新決策紀錄並跑 `npm run check:spec` |
| 文案值、靜態頁內文、資料清理、單一檔案的葉節點內容 | Claude Code 每次指定的檔案 | 可以派給 Gemini |

### 規則

1. 上表標「只有 Claude Code」的範圍，Gemini 一律不碰。
2. Gemini 只做單一檔案或葉節點的工作。派工前 Claude Code 先列出「可以改的檔案清單」。`src/lib/copy.ts` 例外：Claude Code 先建好所有 key 和型別，Gemini 只改字串的值。
3. 每個任務一條分支 `gemini/<里程碑>-<短名>`，從最新的 main 開。收回時先跑 `git diff --name-only main...HEAD`，有清單外的檔案就整個退回；再跑 `npm run check:spec`、`npm run lint`、`npm run typecheck`、`npm test`、`npm run build` 全過才合併。
4. 里程碑照順序做，一次一個；同一時間最多一個 Gemini 任務。
5. Gemini 會用到的共用介面（型別、欄位、props、文案 key）Claude Code 先合併進 main 才開 Gemini 分支。
6. 不給 Gemini 任何金鑰、`.env` 內容或資料庫連線。
7. Gemini 交回的東西不能直接推到 main，一定經過 Claude Code 檢查。
8. 派工說明要貼相關的決策紀錄原文，並要 Gemini 先做「開工前一致性檢查」，有衝突就停下回報。
9. Gemini CLI 裝在 Ivy 的 Mac 上，安裝前先問 Ivy；要付費或綁卡先問 Ivy。

派工指令範本：

```text
git switch main && git pull && git switch -c gemini/m5-static-pages
gemini -p "先讀 docs/DECISIONS.md 和 docs/spec/02-pages.md 的「關於、條款、隱私」。
先檢查任務和這些規格有沒有衝突，有就只列出衝突、不要改檔案。
相關決策：網站名稱「支持台貨」；產地分四類：台灣製造、台灣加工、台灣品牌國外製造、非台灣製造。
你只能修改：src/app/(site)/about/page.tsx、src/app/(site)/terms/page.tsx、src/app/(site)/privacy/page.tsx。
不要新增其他檔案、不要改設定、不要裝套件，只用 src/components/ui 的元件，不寫顏色。
完成後列出你改了哪些檔案。"
git diff --name-only main...HEAD
npm run check:spec && npm run lint && npm run typecheck && npm test && npm run build
```
