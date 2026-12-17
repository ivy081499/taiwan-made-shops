## 技術架構與既有程式碼起點

已經有一份可以 build 的專案骨架，從它接著做，不要重開新專案。骨架已推上 GitHub 公開庫 `ivy081499/taiwan-made-shops` 的 main，在 Mac 上用 `git clone https://github.com/ivy081499/taiwan-made-shops.git` 拿到。因為 repo 是公開的，金鑰一律不能進 Git。

| 項目 | 選擇 | 備註 |
| --- | --- | --- |
| 框架 | Next.js 15（App Router、TypeScript strict） | 骨架是 15.5，React 19 |
| 樣式 | Tailwind CSS 4 | 顏色、字體集中在 design tokens（見 `spec/06-design.md`） |
| 資料庫、登入、私人文件 | Supabase（Postgres、Auth、Storage 私人桶） | 用 `@supabase/ssr` 分 server／browser client |
| 照片與影片 | 評論照片影片：Supabase 私人桶（12/15）；商品圖：Cloudflare R2（開通後） | 見 `spec/04-media.md` |
| 部署 | Vercel | 用 Vercel CLI 部署；先用 `zhichi-taihuo.vercel.app`；伺服器區域東京 `hnd1`（`vercel.json`，和 Supabase 同區） |
| 地圖（選配） | Google 地圖連結（免費）＋ Maps Embed 嵌入（選配，免費但要金鑰） | 免費；階段 1 不做 |
| 防機器人 | Cloudflare Turnstile | 免費；用在每一則評論（免登入）、新增店家、匿名檢舉 |
| 測試 | Vitest（邏輯）、Playwright（頁面冒煙測試） | 新增 |

目前的進度與每個里程碑在哪個分支，看 `docs/STATUS.md`；這裡只寫架構。

- **三套環境（12/16）**：

  | 環境 | 資料庫 | 設定放哪 | 登入 |
  | --- | --- | --- | --- |
  | 正式（zhichi-taihuo.vercel.app） | Supabase `zhichi-taihuo`（pjauwxpqfurlxhkcflqc，全部政府資料） | Vercel Production 環境變數；本機只有備份腳本用 `.env.local` | Google、LINE |
  | 開發（本機 `npm run dev`）與 Vercel 預覽版 | Supabase `zhichi-taihuo-dev`（vikahrivwzhbkffvjboc，有效標章子集：610 家、3 萬商品） | `.env.development.local`（覆蓋 `.env.local`）、Vercel Preview 環境變數 | 開發專用 Email 登入連結（`DEV_EMAIL_LOGIN=1`，本機需 `NODE_ENV !== "production"`，`VERCEL_ENV=preview` 可用 production 建置，`VERCEL_ENV=production` 一律關閉） |
  | e2e 測試 | 不連資料庫，用範例資料 | 指令裡把 Supabase 變數清空 | — |

  開發庫的結構和正式庫一樣（0001～0007）；新 migration 先套開發庫、測過，再等 Ivy 同意套正式庫。開發庫 7 天沒用會被 Supabase 暫停，到後台按恢復即可。
- 有 Supabase 環境變數就讀資料庫，沒有就用 `src/lib/sample-data.ts` 的範例資料（篩選與排序規則和 SQL 一樣），所以沒接雲端也能跑頁面與 e2e。
- 資料庫正本在 `docs/sql/`，到里程碑才複製到 `supabase/migrations/`（目前放了 0001、0002）。

資料夾慣例（在骨架上擴充）：

```text
src/
  app/
    (site)/            公開頁面：首頁、搜尋、店家頁、關於、條款、隱私
    (auth)/            登入、onboarding、登入 callback（階段 2）
    me/                我新增的店家（階段 2）
    admin/             管理後台（階段 2）
    dashboard/         店家後台（階段 3）
    api/               route handlers（需要時才加；登入走 Supabase，檢舉走 server action）
  components/
    ui/                共用元件，只讀 design tokens
    sections/          畫面區塊，只吃 props（見 spec/02-pages.md「版面架構」）
  lib/
    supabase/server.ts、browser.ts、admin.ts（service role，只能在 server 用）
    data/              讀取
    actions/           寫入（server action）
    storage/           R2 介面
    validation/        zod schema
    origin.ts          產地等級文字、排序、比較
supabase/migrations/   SQL
scripts/               匯入店家等一次性腳本
docs/                  HANDOFF.md、DECISIONS.md、spec/、milestones/、sql/
```

原則：資料讀取用 Server Components；寫入用 Server Actions 並以 zod 驗證；`SUPABASE_SERVICE_ROLE_KEY` 只出現在 `lib/supabase/admin.ts` 與 `scripts/`，絕不進到瀏覽器。
