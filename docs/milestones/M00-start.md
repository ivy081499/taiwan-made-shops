# M0 起手：拿到程式、讀規格

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


```text
請在目前資料夾執行：
git clone https://github.com/ivy081499/taiwan-made-shops.git
cd taiwan-made-shops && npm install && npm run build
讀 docs/HANDOFF.md、docs/DECISIONS.md、docs/spec/ 全部、docs/milestones/M01-infra.md。
照 HANDOFF.md 的「開工前一致性檢查」做一次，把檢查結果列給我（衝突、缺漏、過時用語；沒有就寫「無衝突」）。
再用 5 行以內告訴我：你理解的目標、技術架構、M1 要做什麼。先不要改任何程式。
```

驗收：

- [ ] `npm run build` 成功
- [ ] 一致性檢查結果已列出
- [ ] 摘要提到「先做功能、樣式用 design tokens、版面分層」

## 環境設定（Claude Code 自己做，不要等 Ivy 提醒）

原則：能用指令做的都由 Claude Code 做。只有三種步驟交給 Ivy：**開帳號（同意對方條款）、第一次登入或授權（瀏覽器按允許）、任何付款或綁卡**。碰到這三種就停下來，給她確切的網址和一行步驟，等她說好了再繼續。只用免費方案，任何會花錢的選項都不選。金鑰只寫進 `.env.local` 和 Vercel 環境變數，不印在對話裡、不進 Git。CLI 一律用 `npx` 執行，不全域安裝。

| 服務 | Claude Code 做 | 交給 Ivy（停下來等） |
| --- | --- | --- |
| GitHub | `gh auth status` 確認登入；用 `gh api` 開 Dependabot 警示與 secret scanning；加 `.github/dependabot.yml` | `gh auth login` 時在瀏覽器按授權 |
| Supabase | `npx supabase login`；`npx supabase projects create zhichi-taihuo`（Free、區域 ap-northeast-1、資料庫密碼自動產生並存進 `.env.local`）；`npx supabase link`；用 `npx supabase projects api-keys` 拿金鑰寫進 `.env.local` | 到 https://supabase.com/dashboard 用 GitHub 註冊；`supabase login` 時在瀏覽器按授權 |
| Vercel | `npx vercel login`；`npx vercel link --yes --project zhichi-taihuo`；`npx vercel git connect`；用 `npx vercel env add` 把 `.env.local` 的值逐一加到 production、preview、development | 到 https://vercel.com/signup 選 Hobby、用 GitHub 註冊；`vercel login` 時按授權 |
| Cloudflare | `npx wrangler login`；`npx wrangler r2 bucket create zhichi-taihuo-media`；`npx wrangler r2 bucket cors set` 只允許本機與 vercel.app 網域 PUT；開公開讀取網址 | 到 https://dash.cloudflare.com/sign-up 註冊；`wrangler login` 時按授權；啟用 R2 時 Cloudflare 要先綁付款方式（免費額度內 US$0 ≈ NT$0），綁不綁由 Ivy 決定，不綁就先跳過 R2，M8 前再問 |
| Cloudflare（控制台才有的步驟） | 把確切網址和要填的值列給 Ivy：R2 → 管理 API 權杖（只給這個 bucket 讀寫）、Turnstile → 新增網站（網域 localhost 與 zhichi-taihuo.vercel.app）、帳單 → 通知（超過 US$1 ≈ NT$32 寄信）；她貼回值後由 Claude Code 寫進 `.env.local` 和 Vercel | 照清單在控制台點完，把值貼給 Claude Code |
| Gemini CLI | `npx @google/gemini-cli --version` 確認能跑 | 第一次執行時用個人 Google 帳號登入 |
| Google、LINE 登入 | M7 才做；Claude Code 列出控制台確切網址與要填的值 | 在 Google Cloud Console、LINE Developers 建 OAuth 用戶端（要她的帳號） |

驗收（環境）：

- [ ] `npx supabase status` 或 `projects list` 看得到 zhichi-taihuo，方案是 Free
- [ ] `npx vercel env ls` 列得出 Supabase 的三個變數，方案是 Hobby
- [ ] `npx wrangler r2 bucket list` 看得到 zhichi-taihuo-media（Ivy 選擇先不綁卡時標「略過，M8 前再問」）
- [ ] `git status` 沒有 `.env.local`；`npm run check:spec` 通過
- [ ] 列出還等 Ivy 的步驟（沒有就寫「無」）

Gemini：無。
