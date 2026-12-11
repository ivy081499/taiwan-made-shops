# M1 基礎建設、主題 B、資安底線

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


相關規格：`spec/06-design.md`、`spec/07-security.md`「基本防護」、`spec/02-pages.md`「版面架構」。

```text
1. 安裝 @supabase/ssr、zod、server-only；開發用 vitest、@testing-library/react、@playwright/test、@axe-core/playwright。
2. 建 src/lib/supabase/server.ts、browser.ts、middleware 用的 updateSession；service role client 放 src/lib/supabase/admin.ts，開頭 import 'server-only'。
3. 主題層：src/styles/themes/default.css 放主題 B 全部 tokens（照 spec/06-design.md 的表），globals.css 用 @theme 接上；next/font 載 Noto Sans TC。
4. 建 src/components/ui/ 共用元件，只用 tokens。建 src/components/sections/、src/lib/data/、src/lib/actions/、src/lib/storage/ 空資料夾與 README 一行說明。
5. 現有頁面與元件改用 ui 元件與 tokens；站名用 src/lib/site.ts 的 SITE_NAME（「支持台貨」）。
6. npm scripts：check:tokens、check:spec（已在 repo 的 scripts/check-spec.mjs）、test、test:e2e、typecheck、lint。
7. 加 git pre-commit hook：.githooks/pre-commit 跑 npm run check:spec，package.json 的 prepare 設 git config core.hooksPath .githooks。
8. CI（.github/workflows/ci.yml）：check:spec、check:tokens、lint、typecheck、test、build、npm audit --audit-level=high、gitleaks。
9. next.config 加 spec/07-security.md 列的安全標頭與 CSP。
10. /dev/ui 元件總覽頁，只在開發環境顯示。
```

驗收：

- [ ] build、typecheck、check:tokens、check:spec 都通過
- [ ] 改 `themes/default.css` 的 `--color-primary`，全站主色跟著變
- [ ] `/dev/ui` 看得到所有元件的一般、hover、focus、disabled 狀態
- [ ] 用 Tab 走完首頁，焦點看得見
- [ ] 資安：client component import `admin.ts` 時 build 會失敗；回應標頭有 CSP；故意在檔案寫一個 banned-terms.txt 裡的用語，commit 會被擋

Gemini：無（共用區）。
