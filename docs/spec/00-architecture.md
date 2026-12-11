## 技術架構與既有程式碼起點

已經有一份可以 build 的專案骨架，從它接著做，不要重開新專案。骨架已推上 GitHub 公開庫 `ivy081499/taiwan-made-shops` 的 main，在 Mac 上用 `git clone https://github.com/ivy081499/taiwan-made-shops.git` 拿到。因為 repo 是公開的，金鑰一律不能進 Git。

| 項目 | 選擇 | 備註 |
| --- | --- | --- |
| 框架 | Next.js 15（App Router、TypeScript strict） | 骨架是 15.5，React 19 |
| 樣式 | Tailwind CSS 4 | 顏色、字體集中在 design tokens（見 `spec/06-design.md`） |
| 資料庫、登入、私人文件 | Supabase（Postgres、Auth、Storage 私人桶） | 用 `@supabase/ssr` 分 server／browser client |
| 照片與影片 | Cloudflare R2 | 伺服器發預簽網址，見 `spec/04-media.md` |
| 部署 | Vercel | 接 GitHub，push 到 main 自動部署；先用 `zhichi-taihuo.vercel.app` |
| 地圖（選配） | Google 地圖連結（免費）＋ Maps Embed 嵌入（選配，免費但要金鑰） | 免費；階段 1 不做 |
| 防機器人 | Cloudflare Turnstile | 免費；用在第一次發文、上傳、新增店家、匿名檢舉 |
| 測試 | Vitest（邏輯）、Playwright（頁面冒煙測試） | 新增 |

骨架目前有的東西：

- 頁面：`/`、`/search`、`/shops/[slug]`、`/about`、404。
- `src/lib/types.ts`：產地等級（`made_in_taiwan`／`processed_in_taiwan`／`taiwan_brand`／`not_taiwan`）、可信度（`official`／`evidence`／`self_declared`）、縣市清單、`Shop` 型別。
- `src/lib/data/shops.ts`、`categories.ts`：有 Supabase 環境變數就讀資料庫（店家走 `search_shops`），沒有就用 `sample-data.ts` 的範例（3 家店、1 個商品、21 個小類），篩選與排序規則和 SQL 一樣。
- `supabase/migrations/`：舊的 `0001_shops.sql`、`0002_reviews_and_claims.sql` 從沒執行過，已刪除；現在只有 README，M2 起依里程碑放入 `docs/sql/` 的檔案。
- 元件：`OriginBadge`、`SearchForm`、`ShopCard`、`SiteHeader`、`SiteFooter`。

資料夾慣例（在骨架上擴充）：

```text
src/
  app/
    (site)/            公開頁面：首頁、搜尋、店家頁、關於、條款、隱私
    (auth)/            登入、onboarding、登入 callback（階段 2）
    me/                我的評論、我新增的店家（階段 2）
    admin/             管理後台（階段 2）
    dashboard/         店家後台（階段 3）
    api/               route handlers（LINE 登入、檢舉表單）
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
