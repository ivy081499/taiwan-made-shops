# 台灣製造店家網站

幫台灣人找到真正在台灣製造的店家與商品，支持國貨。第一個分類是「日用品」。

## 技術

| 項目 | 用什麼 |
| --- | --- |
| 網站框架 | Next.js 15（App Router、TypeScript） |
| 樣式 | Tailwind CSS 4 |
| 資料庫、登入、圖片 | Supabase（Postgres、Auth、Storage） |
| 部署 | Vercel |

## 開發階段

1. **第一階段（目前）**：只能瀏覽與搜尋。先收錄 100 家日用品店家。
2. **第二階段**：路人可新增店家、寫評論（品質分數、產地可信度分開打分，附證據）。
3. **第三階段**：店家認領、回覆評論、付費功能。

## 第一次在自己電腦上跑起來

需要先裝好 [Node.js](https://nodejs.org/) 20 以上的版本。

```bash
git clone https://github.com/ivy081499/taiwan-made-shops.git
cd taiwan-made-shops
npm install
npm run dev
```

打開瀏覽器到 http://localhost:3000 就能看到網站。還沒接 Supabase 時，畫面會顯示 3 筆範例店家。

## 接上 Supabase（之後再做）

1. 到 Supabase 建立專案（免費方案即可）。
2. 在後台 SQL Editor 依序執行 `supabase/migrations/0001_shops.sql`。
   `0002_reviews_and_claims.sql` 是第二階段才需要的。
3. 把 `.env.example` 複製成 `.env.local`，填入 Project Settings → API 裡的網址與 anon key。
4. 重新執行 `npm run dev`，網站就會改讀資料庫裡的店家。

`.env.local` 不會被上傳到 GitHub，金鑰不要寫進程式碼。

## 資料夾說明

```
src/
  app/
    page.tsx              首頁
    search/page.tsx       搜尋頁（關鍵字、分類、縣市、產地等級）
    shops/[slug]/page.tsx 店家頁
    about/page.tsx        關於與產地等級說明
  components/             共用畫面元件
  lib/
    types.ts              資料型別、產地等級、縣市清單
    shops.ts              讀取店家資料（有 Supabase 讀資料庫，沒有就用範例）
    sample-data.ts        範例店家
    supabase.ts           Supabase 連線
supabase/migrations/      資料庫結構 SQL
```

## 產地等級

| 代碼 | 顯示文字 |
| --- | --- |
| `full` | 全台灣製造 |
| `partial` | 部分台灣製造 |
| `brand_only` | 台灣品牌、國外製造 |

## 常用指令

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發模式 |
| `npm run build` | 建置正式版本 |
| `npm run start` | 執行建置好的版本 |
| `npm run lint` | 檢查程式碼 |
